// Modulo "secret": interfaccia dei segreti (easter egg). Le regole sono in js/features/secret.js.
// - Bigliettini: col nome Carmela (cuori) o femministi (pugnetto alzato e simbolo di Venere).
// - 8 marzo: una mimosa sul davanzale (si tocca) e un rametto sulla testa del cucciolo.
// - Stelle: di notte, alla finestra, cinque stelline luminose disegnano una M: toccate in ordine.
// - Gli altri segreti (xilofono, caramelle mou, passeggiate) li segnano i loro moduli: qui si festeggia
//   una volta su ogni telefono appena compaiono in s.secret.found (anche quelli trovati dall'altro).
// - Diario, Collezioni: la tessera "Segreti" con gli indizi di quelli non ancora trovati.
import * as SE from '../features/secret.js';

const st = { ui: null, stars: [], starsAt: 0, seen: null, last: 0, fist: 0, sent: {} };
const MIMOSA_AT = { x: 110, y: 219 };

const CSS = `
@keyframes seFall { from { transform: translateY(-40px) rotate(0deg); opacity: 1; } 85% { opacity: 1; } to { transform: translateY(560px) rotate(540deg); opacity: 0; } }
.se-fall { animation: seFall 2.6s cubic-bezier(.4,.1,.7,1) forwards; transform-box: fill-box; transform-origin: center; }
@keyframes seTw { 0%, 100% { opacity: .75; } 50% { opacity: 1; } }
.se-star { animation: seTw 2.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { .se-star { animation: none; } }
@keyframes seShoot { from { transform: translate(0, 0); opacity: 0; } 10% { opacity: 1; } to { transform: translate(-150px, 90px); opacity: 0; } }
.se-shoot { animation: seShoot 1.4s ease-in forwards; }
@keyframes seGlow { 0% { opacity: 0; } 20%, 80% { opacity: 1; } 100% { opacity: 0; } }
.se-glow { animation: seGlow 4.5s ease-in-out forwards; }
.se-list { display: grid; gap: 8px; }
.se-row { display: grid; grid-template-columns: 40px 1fr; gap: 10px; align-items: center; border: 2px solid #f1e3f7; background: #fbf6fd; border-radius: 16px; padding: 8px 10px; }
.se-row svg { width: 40px; height: 40px; }
.se-row b { display: block; font: 600 16px/1.15 Fredoka, Nunito, sans-serif; }
.se-row small { display: block; color: #6b5674; font-weight: 700; font-size: 13.5px; line-height: 1.3; }
.se-row.unk { border-style: dashed; }
`;

// ---------- disegni ----------
const CANDY_COLORS = ['#ff8fb0', '#ffc23d', '#8a5cf6', '#5fb8ff', '#7fd16a', '#ff5a5a'];
const candy = (c, letter) => `<g><path d="M-14 -6 l6 6 -6 6z M14 -6 l-6 6 6 6z" fill="${c}" opacity=".8"/><ellipse rx="9" ry="7" fill="${c}"/>${letter ? '<text y="3.5" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="10" fill="#fff">M</text>' : '<path d="M-5 -3 q5 -3 10 0" stroke="#fff" stroke-width="2" fill="none" opacity=".7"/>'}</g>`;
const star4 = (x, y, r, fill) => `<path d="M${x} ${y - r} Q${x + r * .2} ${y - r * .2} ${x + r} ${y} Q${x + r * .2} ${y + r * .2} ${x} ${y + r} Q${x - r * .2} ${y + r * .2} ${x - r} ${y} Q${x - r * .2} ${y - r * .2} ${x} ${y - r}Z" fill="${fill}"/>`;
const PIN = '<g><circle r="11" fill="#e03131" stroke="#a51d1d" stroke-width="2"/><circle cx="0" cy="-3" r="4" fill="none" stroke="#fff" stroke-width="2"/><path d="M0 1 v6 M-3 4 h6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>';
const NOTE = '<g fill="#8a5cf6"><ellipse cx="-4" cy="6" rx="5" ry="4"/><rect x="0" y="-10" width="2.4" height="16"/><path d="M2.4 -10 q8 2 6 9 q-1 -5 -6 -5z"/></g>';
const VENUS = (c = '#8a5cf6') => `<g><circle cx="0" cy="-6" r="7" fill="none" stroke="${c}" stroke-width="3"/><path d="M0 1 v9 M-4 6 h8" stroke="${c}" stroke-width="3" stroke-linecap="round"/></g>`;
const FIST = '<g><rect x="-6" y="-2" width="12" height="12" rx="3" fill="#ffd9c2" stroke="#2b1838" stroke-width="1.6"/><path d="M-6 2 h12 M-6 6 h12" stroke="#2b1838" stroke-width="1"/><rect x="-4" y="10" width="8" height="8" fill="#ffd9c2" stroke="#2b1838" stroke-width="1.6"/></g>';
const mimosaBalls = (pts) => pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd93d"/><circle cx="${x - r * .3}" cy="${y - r * .3}" r="${r * .4}" fill="#fff2a8"/>`).join('');
function mimosaVase() {
  return `<g transform="translate(${MIMOSA_AT.x} ${MIMOSA_AT.y})">
    <path d="M-8 -26 q-10 -14 -16 -30 M0 -26 q0 -18 2 -36 M8 -26 q10 -12 18 -28" stroke="#6a9a4a" stroke-width="2" fill="none"/>
    <g fill="#7fb85a"><path d="M-14 -40 q-8 -2 -10 2 q6 2 10 -2z"/><path d="M14 -40 q8 -2 10 2 q-6 2 -10 -2z"/></g>
    ${mimosaBalls([[-24, -56, 4], [-20, -62, 3.4], [-28, -50, 3], [2, -62, 4], [-3, -66, 3.4], [6, -68, 3.2], [26, -54, 4], [22, -60, 3.4], [30, -48, 3]])}
    <path d="M-10 -26 h20 l-3 26 h-14z" fill="#bfe4ff" stroke="#8fb8d8" stroke-width="1.5" opacity=".9"/></g>`;
}
// 25 novembre: un paio di scarpette rosse sul pavimento, in un angolo. Niente scritte.
const RED_SHOES = `<g transform="translate(52 470)" opacity=".95"><g><path d="M-22 0 q0 -9 8 -10 l4 0 q2 5 8 6 q4 1 4 4 z" fill="#d62828"/><path d="M-22 0 h24" stroke="#8f1414" stroke-width="2"/><path d="M-20 0 v5" stroke="#8f1414" stroke-width="2.4" stroke-linecap="round"/></g><g transform="translate(26 -2)"><path d="M-22 0 q0 -9 8 -10 l4 0 q2 5 8 6 q4 1 4 4 z" fill="#e03131"/><path d="M-22 0 h24" stroke="#8f1414" stroke-width="2"/><path d="M-20 0 v5" stroke="#8f1414" stroke-width="2.4" stroke-linecap="round"/></g></g>`;
const ROW_ICONS = {
  caramella: '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M0 10 C-14 0 -10 -12 0 -6 C10 -12 14 0 0 10Z" fill="#ff4d7a"/></svg>',
  girlpower: `<svg viewBox="-20 -20 40 40" aria-hidden="true"><g transform="translate(-6 0)">${VENUS()}</g><g transform="translate(10 -4) scale(.8)">${FIST}</g></svg>`,
  mimosa: `<svg viewBox="-20 -20 40 40" aria-hidden="true">${mimosaBalls([[-8, -4, 5], [0, -10, 5], [8, -4, 5], [0, 2, 5]])}</svg>`,
  melodia: `<svg viewBox="-20 -20 40 40" aria-hidden="true">${NOTE}</svg>`,
  caramello: '<svg viewBox="-20 -20 40 40" aria-hidden="true"><path d="M-11 -4 h22 q0 14 -11 14 q-11 0 -11 -14z" fill="#c9772b"/><ellipse cy="-4" rx="11" ry="4" fill="#e8a24a"/><path d="M-3 -6 q3 -8 9 -10" stroke="#f5c27a" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
  mou: `<svg viewBox="-20 -20 40 40" aria-hidden="true">${candy('#e8a965')}</svg>`,
  tramonto: `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="16" fill="#ffb8a1"/>${candy('#ff5a5a', true)}</svg>`,
  stelle: `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="17" fill="#171437"/><path d="M-10 9L-8 -9L0 3L8 -9L10 9" fill="none" stroke="#fff0ad" stroke-width="1" opacity=".55"/>${[[-10, 9], [-8, -9], [0, 3], [8, -9], [10, 9]].map(([x, y]) => star4(x, y, 3.2, '#fff6a8')).join('')}</svg>`,
  spilla: `<svg viewBox="-20 -20 40 40" aria-hidden="true">${PIN}</svg>`,
};
const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#f3e8ff"/><text x="20" y="27" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="19" fill="#8a5cf6">?</text><g transform="translate(30 10) scale(.5)">${candy('#ff8fb0')}</g></svg>`;

// ---------- effetti ----------
function candyRain(ui, letter) {
  for (let i = 0; i < 26; i++) {
    const x = 20 + Math.random() * 350, d = Math.random() * 1.4, k = .7 + Math.random() * .6;
    ui.fxAdd(`<g transform="translate(${x.toFixed(0)} 0) scale(${k.toFixed(2)})"><g class="se-fall" style="animation-delay:${d.toFixed(2)}s">${candy(CANDY_COLORS[i % 6], letter && i % 3 === 0)}</g></g>`, ui.G.fx2, 4200);
  }
  [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => ui.beep(f, 0.12, 'triangle', 0.05, i * 0.1));
}
const NOTE_HZ = [523, 587, 659, 698, 784, 880, 988, 1046];
function singBack(ui) {
  SE.CARMELA_TUNE.forEach((n, i) => ui.beep(NOTE_HZ[n], 0.22, 'sine', 0.06, 0.4 + i * 0.28));
}
function shootingStar(ui) {
  ui.fxAdd(`<g transform="translate(176 86)"><g class="se-shoot"><path d="M0 0 l26 -14" stroke="#fff6a8" stroke-width="3" stroke-linecap="round" opacity=".7"/>${star4(0, 0, 6, '#fff')}</g></g>`, ui.G.fx, 1600);
  ui.fxAdd('<g class="se-glow"><text x="110" y="208" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="17" fill="#fff6a8" stroke="#171437" stroke-width="3" paint-order="stroke">Carmela</text></g>', ui.G.fx, 4600);
  [1318, 1568, 2093].forEach((f, i) => ui.beep(f, 0.18, 'sine', 0.04, i * 0.12));
}

// La festa per un segreto. mine = l'ho trovato io; byName = chi l'ha trovato, se è stato l'altro.
function celebrate(ui, key, coins, mine, byName) {
  const s = ui.s;
  if (!s || !s.pet) return;
  const d = SE.SECRETS[key];
  if (key === 'caramella') {
    ui.hearts(6, '#ff4d7a');
    ui.setAnim('love', 2000);
    ui.say('Ho letto un nome bellissimo. Lo dico piano: Car-me-la.', 3600);
    ui.sfx.love();
  } else if (key === 'girlpower') {
    st.fist = performance.now() + 7000;
    ui.setAnim('happy', 2400);
    ui.sparkle(ui.view.x, ui.petBase() - 120, '#8a5cf6');
    ui.say('Girl power.', 2600);
    [392, 523, 659, 784].forEach((f, i) => ui.beep(f, 0.16, 'square', 0.03, i * 0.13));
  } else if (key === 'mimosa') {
    ui.sparkle(MIMOSA_AT.x, MIMOSA_AT.y - 50, '#ffd93d');
    ui.hearts(3, '#ffd93d');
    ui.say('Una mimosa per tutte le donne del nido. Auguri!', 3600);
    ui.sfx.love();
  } else if (key === 'melodia') {
    ui.setAnim('love', 2600);
    singBack(ui);
    ui.say('La la la… questa la conosco!', 3400);
  } else if (key === 'caramello') {
    ui.sparkle(ui.view.x, ui.petBase() - 90, '#e8a24a');
    ui.say('Caramello! Con un goccio di latte potrebbe diventare qualcosa di ancora più dolce…', 4200);
  } else if (key === 'mou') {
    candyRain(ui);
    ui.say('Caramelle mou. Le più buone del mondo.', 3400);
  } else if (key === 'tramonto') {
    candyRain(ui, true);
    ui.hearts(3, '#ff8fb0');
    ui.say('Dal tramonto in collina ho portato una caramella. Ha una M sopra.', 4200);
  } else if (key === 'stelle') {
    shootingStar(ui);
    ui.setAnim('love', 2000);
  } else if (key === 'spilla') {
    ui.sparkle(ui.view.x, ui.petBase() - 100, '#e03131');
    ui.say('Oggi è il 25 novembre. Ho trovato una spilla rossa e la porto con me: per dire no alla violenza sulle donne.', 5200);
  }
  if (d && coins !== 0) setTimeout(() => ui.toast(`Segreto scoperto: ${ui.esc(d.label)}!${byName ? ` (da ${ui.esc(byName)})` : ''}${coins ? ` +${coins}` : ''}`, '#8a5cf6'), 2400);
}

async function discover(ui, key) {
  const r = await ui.act('secret.found', { key }, true);
  if (r && r.ok && r.again) celebrate(ui, key, 0, true); // già trovato: la festa si rifà, senza premio
  // la prima volta ci pensa frame(), come per tutti gli altri segreti
}

// ---------- tocchi ----------
const nightNow = (ui) => SE.isNight(ui.s, ui.now());
function onStageDown(e) {
  const ui = st.ui;
  if (!ui || !ui.s || !ui.me || e.target.closest('button')) return;
  const s = ui.s, v = ui.view;
  if (v.capture || v.mode !== 'idle' || s.phase !== 'pet' || !s.pet || s.pet.away) return;
  const pt = ui.svgPoint(e), t = ui.now();
  const now = performance.now();
  // la mimosa dell'8 marzo
  if (SE.isWomensDay(s, t) && Math.abs(pt.x - MIMOSA_AT.x) < 30 && pt.y > MIMOSA_AT.y - 76 && pt.y < MIMOSA_AT.y + 4) {
    e.stopPropagation();
    discover(ui, 'mimosa');
    return;
  }
  // le stelle della M, di notte, in ordine
  if (nightNow(ui)) {
    const i = SE.M_STARS.findIndex(([x, y]) => Math.hypot(pt.x - x, pt.y - y) < 13);
    if (i >= 0) {
      e.stopPropagation();
      if (now - st.starsAt > 8000) st.stars = [];
      st.starsAt = now;
      if (i === st.stars.length) {
        st.stars.push(i);
        ui.beep(1046 + i * 120, 0.1, 'sine', 0.03);
        if (st.stars.length === SE.M_STARS.length) { st.stars = []; discover(ui, 'stelle'); }
      } else st.stars = i === 0 ? [0] : [];
      ui.redrawRoom();
      return;
    }
  }
}

// ---------- Diario ----------
function list(ui) {
  const f = SE.foundOf(ui.s), esc = ui.esc;
  // i segreti con una data (8 marzo, 25 novembre), finché non trovati, si vedono solo nel loro giorno
  const shown = Object.values(SE.SECRETS).filter(d => f[d.id] || SE.shownOn(ui.s, ui.now(), d.id));
  const later = Object.keys(SE.SECRETS).length - shown.length;
  const rows = shown.map(d => {
    const e = f[d.id];
    if (!e) return `<div class="se-row unk"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#efe6f4"/><text x="20" y="26" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="17" fill="#b9a6c6">?</text></svg><div><b>???</b><small>${esc(d.hint)}</small></div></div>`;
    const who = e.by && ui.s.players[e.by] ? ui.s.players[e.by].name : null;
    return `<div class="se-row">${ROW_ICONS[d.id]}<div><b>${esc(d.label)}</b><small>Scoperto il ${new Date(e.at).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}${who ? ` da ${esc(who)}` : ''}${e.n > 1 ? `, e ritrovato ${e.n - 1} ${e.n === 2 ? 'volta' : 'volte'}` : ''}.</small></div></div>`;
  }).join('');
  return `<h3>Segreti</h3><p class="muted">Nel nido ci sono cose nascoste. Gli indizi aiutano, un po'.</p><div class="se-list">${rows}</div>`
    + (later ? '<p class="muted">Altri segreti compaiono solo nei loro giorni.</p>' : '');
}

export default {
  id: 'secret',
  games: [],
  install(ui) {
    st.ui = ui;
    const el = document.createElement('style');
    el.textContent = CSS;
    document.head.appendChild(el);
    const stage = document.getElementById('stage');
    if (stage) stage.addEventListener('pointerdown', onStageDown, true);
  },
  // Eventi del nucleo (non dei moduli): i bigliettini.
  onCoreEvent(ev, ui, mine) {
    if (ev.type !== 'note' || !mine || !ev.result || !ev.result.ok || !ui.s) return;
    const n = (ui.s.notes || []).find(x => x.id === ev.result.id);
    const key = n && SE.noteSecret(n.text);
    if (key && !st.sent[ev.result.id]) { st.sent[ev.result.id] = true; setTimeout(() => discover(ui, key), 900); }
  },
  petOverlay(ui, p) {
    let out = '';
    if (ui.s && SE.foundOf(ui.s).spilla && SE.isNov25(ui.s, ui.now())) out += `<g transform="translate(72 92) scale(.42)">${PIN}</g>`;
    if (ui.s && SE.isWomensDay(ui.s, ui.now())) out += `<g transform="translate(80 30) rotate(20)"><path d="M0 0 q-6 -8 -4 -16" stroke="#6a9a4a" stroke-width="2" fill="none"/>${mimosaBalls([[-4, -16, 3.4], [0, -12, 3], [-8, -12, 2.8], [3, -18, 2.6]])}</g>`;
    if (performance.now() < st.fist) out += `<g transform="translate(106 30) scale(1.7)">${FIST}</g><g transform="translate(60 100) scale(1.3)">${VENUS()}</g>`;
    return out;
  },
  // Di notte, alla finestra: cinque stelle guida e piccoli punti di luce disegnano una M.
  drawItems(ui) {
    const s = ui.s;
    if (!s || s.phase !== 'pet' || !s.pet || s.pet.away) return '';
    const mimosa = (SE.isWomensDay(s, ui.now()) ? mimosaVase() : '') + (SE.isNov25(s, ui.now()) ? RED_SHOES : '');
    if (!nightNow(ui)) return mimosa;
    const points = SE.M_STARS;
    const thread = points.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
    const smallStars = points.slice(0, -1).map(([x, y], i) => {
      const [x2, y2] = points[i + 1];
      const sx = (x + x2) / 2, sy = (y + y2) / 2;
      const dx = x * .73 + x2 * .27, dy = y * .73 + y2 * .27;
      return `${star4(sx, sy, 1.8, '#fff6c4')}<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r=".8" fill="#fff" opacity=".85"/>`;
    }).join('');
    const halo = '<defs><radialGradient id="seStarHalo"><stop stop-color="#fff8cf" stop-opacity=".66"/><stop offset=".45" stop-color="#ffe49a" stop-opacity=".25"/><stop offset="1" stop-color="#ffe49a" stop-opacity="0"/></radialGradient></defs>';
    return mimosa + halo + `<g clip-path="url(#winClip)"><path d="${thread}" fill="none" stroke="#ffe49a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity=".13"/><path d="${thread}" fill="none" stroke="#fff3b4" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>${smallStars}${points.map(([x, y], i) => {
      const lit = st.stars.includes(i);
      return `<g class="se-star" style="animation-delay:${i * 0.37}s"><circle cx="${x}" cy="${y}" r="${lit ? 11 : 9}" fill="url(#seStarHalo)"/>${star4(x, y, lit ? 5.2 : 4, lit ? '#fff' : '#fff6a8')}<circle cx="${x}" cy="${y}" r="1" fill="#fff"/></g>`;
    }).join('')}</g>`;
  },
  frame(ui) {
    if (st.fist && performance.now() > st.fist) { st.fist = 0; ui.redrawRoom(); }
    const r = performance.now();
    if (r - st.last < 1200) return;
    st.last = r;
    const s = ui.s;
    if (!s || !ui.me || !s.pet) return;
    const key = `nido.secret.seen.${ui.me.code}`;
    const found = SE.foundOf(s);
    if (st.seen === null) {
      // alla prima apertura: quelli già trovati da tempo non si festeggiano di nuovo
      st.seen = ui.store.get(key) || {};
      for (const [k, e] of Object.entries(found)) if (!(k in st.seen) && ui.now() - e.at > 10 * 60e3) st.seen[k] = e.at;
      ui.store.set(key, st.seen);
    }
    if (s.pet.away) return;
    for (const [k, e] of Object.entries(found)) {
      if (st.seen[k] === e.at) continue;
      st.seen[k] = e.at;
      ui.store.set(key, st.seen);
      const mine = e.by === ui.me.pid;
      const who = !mine && e.by && s.players[e.by] ? s.players[e.by].name : null;
      celebrate(ui, k, SE.SECRETS[k] ? SE.SECRETS[k].coins : 0, mine, who);
      break; // uno alla volta
    }
  },
  diary(ui) { return ui.s ? list(ui) : ''; },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const n = Object.keys(SE.foundOf(s)).length;
    return [{ id: 'segreti', label: 'Segreti', count: `${n}/${Object.keys(SE.SECRETS).length}`, icon: ICON, section: 'secret' }];
  },
};
