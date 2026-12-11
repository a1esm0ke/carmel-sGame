// Modulo "garden": interfaccia dell'orto sul davanzale.
// - Nella stanza: i vasi sul davanzale (drawItems), con la goccia quando hanno sete e i brillantini quando sono pronti.
//   Toccando un vaso si apre il foglio dell'Orto.
// - Foglio Orto: per ogni vaso semina, annaffia, raccogli; i semi in tasca; il link al reparto Orto del Negozio.
// - Negozio, reparto Orto (ui.shopTabs): semi di stagione e un vaso in più.
// - Diario, Collezioni: l'Erbario con i fiori trovati (diaryTiles + diary).
import * as GD from '../features/garden.js';
import * as R from '../rarity.js';

const INK = '#2b1838';
const SILL = 219;
const POT_X = [50, 80, 166, 138];
const st = { ui: null, pick: null, msg: '', ok: '', seenReady: null, last: 0 };

const CSS = `
@keyframes gdDrop { 0%, 100% { transform: translateY(0); opacity: .95; } 50% { transform: translateY(-3px); opacity: .55; } }
@keyframes gdTw { 0%, 100% { opacity: .2; transform: scale(.6); } 50% { opacity: 1; transform: scale(1); } }
@keyframes gdSway { from { transform: rotate(-3deg); } to { transform: rotate(3deg); } }
@keyframes gdRain { from { transform: translateY(-4px); opacity: 1; } to { transform: translateY(16px); opacity: 0; } }
.gd-drop { animation: gdDrop 1.4s ease-in-out infinite; transform-box: fill-box; }
.gd-tw { animation: gdTw 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
.gd-sway { animation: gdSway 2.6s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
.gd-rain { animation: gdRain .5s linear infinite; }
.og-pots { display: grid; gap: 10px; }
.og-pot { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 10px; align-items: center; border: 2px solid #e6f0df; background: #f7fbf3; border-radius: 18px; padding: 8px 10px; }
.og-pot > svg { width: 64px; height: 64px; }
.og-pot b { display: block; font: 600 17px/1.15 Fredoka, Nunito, sans-serif; }
.og-pot small { display: block; color: #6b5674; font-weight: 700; font-size: 13.5px; line-height: 1.3; }
.og-bars { display: grid; gap: 4px; margin: 5px 0 6px; }
.og-bar { display: grid; grid-template-columns: 54px 1fr; align-items: center; gap: 6px; font-size: 12px; font-weight: 800; color: #6b5674; }
.og-bar i { display: block; height: 8px; border-radius: 99px; background: #e9e1ee; overflow: hidden; }
.og-bar i span { display: block; height: 100%; border-radius: 99px; background: #5fb84a; }
.og-bar.w i span { background: #4aa8ff; }
.og-bar.w.low i span { background: #ff8f5a; }
.og-acts { display: flex; flex-wrap: wrap; gap: 6px; }
.og-acts .btn { min-height: 38px; padding: 0 13px; font-size: 14px; }
.og-seeds { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 2px; }
.og-seeds button { display: inline-flex; align-items: center; gap: 5px; border: 2px solid var(--line); background: #fff; border-radius: 99px; padding: 3px 11px 3px 5px; min-height: 38px; font-weight: 800; font-size: 14px; color: ${INK}; }
.og-seeds button svg { width: 26px; height: 26px; }
.og-seeds button[disabled] { opacity: .45; }
.og-two { background: #fff0c2; border-radius: 14px; padding: 7px 11px; font-weight: 800; font-size: 14px; margin: 0 0 10px; }
.og-herb { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
.og-herb > div { text-align: center; overflow: hidden; border: 1px solid var(--line); border-radius: 14px; padding: 6px 2px 5px; background: #fff; }
.og-herb > div.unk { border-style: dashed; opacity: .7; }
.og-herb > div > svg { width: 46px; height: 46px; display: block; margin: 0 auto 2px; }
.og-herb small { display: block; font-weight: 800; font-size: 11.5px; line-height: 1.15; color: ${INK}; }
.og-herb > div > span { font-size: 10px !important; padding: 1px 5px !important; white-space: nowrap; }
`;

// ---------- disegni ----------
const FLOWER_COLORS_ARC = ['#ff5a5a', '#ffc23d', '#5fb84a', '#3d7bff', '#8a5cf6', '#ff8fb0'];
// Un fiore centrato in (0,0), raggio ~r.
function flowerHead(id, r = 7) {
  const f = GD.FLOWERS[id] || GD.FLOWERS.margherita;
  const n = id === 'margherita' ? 10 : id === 'girasole' ? 12 : 6;
  if (id === 'tulipano') return `<path d="M${-r} ${-r * .2} Q${-r} ${r} 0 ${r} Q${r} ${r} ${r} ${-r * .2} L${r * .45} ${-r * .9} L0 ${-r * .2} L${-r * .45} ${-r * .9}Z" fill="${f.color}" stroke="#c23d6a" stroke-width=".8"/>`;
  if (id === 'lavanda') return Array.from({ length: 6 }, (_, i) => `<ellipse cx="${(i % 2 ? 2 : -2) * r / 7}" cy="${-i * r * .45 + r * .9}" rx="${r * .32}" ry="${r * .26}" fill="${i % 2 ? '#b48ae6' : '#9a70d6'}"/>`).join('');
  if (id === 'rosa') return `<circle r="${r}" fill="${f.color}"/><path d="M${-r * .5} 0 a${r * .5} ${r * .5} 0 1 1 ${r * .6} ${r * .4} a${r * .3} ${r * .3} 0 1 1 ${-r * .1} ${-r * .5}" stroke="#a01c34" stroke-width="1.1" fill="none"/>`;
  const petals = Array.from({ length: n }, (_, i) => {
    const c = id === 'arcobaleno' ? FLOWER_COLORS_ARC[i % 6] : f.color;
    return `<ellipse cx="0" cy="${-r * .62}" rx="${r * (n > 8 ? .2 : .36)}" ry="${r * .45}" fill="${c}" stroke="${id === 'margherita' ? '#e6dcee' : 'none'}" stroke-width=".6" transform="rotate(${(360 / n) * i})"/>`;
  }).join('');
  const glow = f.night ? `<circle r="${r * 1.7}" fill="#dfe8ff" opacity=".35"/>` : id === 'arcobaleno' ? `<circle r="${r * 1.7}" fill="#ffe680" opacity=".35"/>` : '';
  return `${glow}${petals}<circle r="${r * .34}" fill="${f.core}"/>`;
}
export function flowerSvg(id, unknown) {
  if (unknown) return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 38 V22" stroke="#cfc4d6" stroke-width="2.6"/><circle cx="20" cy="16" r="10" fill="#efe6f4"/><text x="20" y="21" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="13" fill="#b9a6c6">?</text></svg>`;
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 38 V20" stroke="#5fb84a" stroke-width="2.6"/><path d="M20 30 q-8 -1 -9 -7 q7 0 9 7z" fill="#5fb84a"/><g transform="translate(20 15)">${flowerHead(id, 11)}</g></svg>`;
}
export function seedSvg(id) {
  const d = GD.SEEDS[id];
  const pic = d.kind === 'flower'
    ? (d.mystery ? `<text x="20" y="26" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="15" fill="#fff">?</text>` : `<g transform="translate(20 21) scale(.75)">${flowerHead(d.flower, 9)}</g>`)
    : `<g transform="translate(20 21)">${fruitBits(id, 1)}</g>`;
  const bg = d.mystery ? '#8a5cf6' : d.kind === 'flower' ? '#e8f6ee' : '#fff0c2';
  return `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 8 h24 v26 a3 3 0 0 1 -3 3 h-18 a3 3 0 0 1 -3 -3z" fill="${bg}" stroke="${INK}" stroke-width="1.6"/><path d="M8 12 h24" stroke="${INK}" stroke-width="1.2" stroke-dasharray="2 2"/>${pic}</svg>`;
}
function fruitBits(seed, k) {
  if (seed === 'fragole') return `<g transform="scale(${k})"><path d="M-4 5 C-8 2 -8 -2 -5.5 -3 q2.5 -1 2.5 1 q0 -2 2.5 -1 C2 -2 2 2 -4 5Z" fill="#ff3d5a"/><path d="M5 6 C1 3 1 -1 3.5 -2 q2.5 -1 2.5 1 q0 -2 2.5 -1 C11 -1 11 3 5 6Z" fill="#ff3d5a" transform="translate(-3 0)"/></g>`;
  if (seed === 'zucca') return `<g transform="scale(${k})"><ellipse rx="8" ry="6" fill="#ff9a3d"/><path d="M-3 -5.5 Q-5 0 -3 5.5 M3 -5.5 Q5 0 3 5.5" stroke="#d9762a" stroke-width="1.2" fill="none"/><path d="M0 -6 v-3" stroke="#5fb84a" stroke-width="2"/></g>`;
  return `<g transform="scale(${k})"><circle r="6" fill="#ff5a5a"/><path d="M0 -6 v-3" stroke="#8a5a3c" stroke-width="1.8"/><path d="M1 -8 q4 -3 6 0 q-3 2 -6 0z" fill="#5fb84a"/></g>`;
}

// La pianta nel vaso (coordinate: base del vaso a y=0, x=0 al centro). Senza tempo: solo dallo stato.
function plantMarkup(pot) {
  const stg = GD.stageOf(pot);
  if (stg === 'empty') return '';
  const d = GD.SEEDS[pot.seed];
  const top = -15;
  if (stg === 'wilted') return `<path d="M0 ${top} q1 -9 -6 -12" stroke="#a8845c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M-6 ${top - 12} q-5 1 -6 5" stroke="#a8845c" stroke-width="2.4" fill="none" stroke-linecap="round"/>`;
  if (stg === 'seed') return `<ellipse cx="0" cy="${top + 0.5}" rx="5" ry="2" fill="#6b4a32"/><path d="M0 ${top} v-3" stroke="#7fd16a" stroke-width="2" stroke-linecap="round"/>`;
  const f = GD.progressOf(pot);
  if (stg === 'sprout') {
    const hgt = 5 + f * 10;
    return `<path d="M0 ${top} v${-hgt}" stroke="#5fb84a" stroke-width="2"/><path d="M0 ${top - hgt} q-7 -1 -7 -6 q6 0 7 6z M0 ${top - hgt} q7 -1 7 -6 q-6 0 -7 6z" fill="#7fd16a"/>`;
  }
  if (d.id === 'melo') {
    const hgt = stg === 'ready' ? 26 : 12 + f * 14, rr = stg === 'ready' ? 14 : 8 + f * 6;
    const apples = stg === 'ready' ? [[-6, -2], [5, -6], [2, 4], [-2, -10]].map(([x, y]) => `<circle cx="${x}" cy="${top - hgt + y}" r="2.6" fill="#ff3d3d"/>`).join('') : '';
    return `<path d="M0 ${top} v${-hgt + 4}" stroke="#8a5a3c" stroke-width="3"/><circle cx="0" cy="${top - hgt}" r="${rr}" fill="#5fb84a"/><circle cx="-4" cy="${top - hgt - 3}" r="${rr * .5}" fill="#7fd16a"/>${apples}`;
  }
  if (d.id === 'zucca') {
    const leaves = `<path d="M0 ${top} q-12 -2 -13 -10 q9 0 13 10z M0 ${top} q11 -3 12 -11 q-9 1 -12 11z" fill="#5fb84a"/>`;
    return leaves + (stg === 'ready' ? `<g transform="translate(0 ${top - 5})">${fruitBits('zucca', 1)}</g>` : `<circle cx="2" cy="${top - 4}" r="${1.5 + f * 2}" fill="#ffc23d"/>`);
  }
  // fragole e fiori: uno stelo che cresce
  const hgt = stg === 'ready' ? 22 : 10 + f * 12;
  const leaves = `<path d="M0 ${top - 6} q-8 -1 -9 -7 q7 0 9 7z M0 ${top - 9} q8 -1 9 -7 q-7 0 -9 7z" fill="#7fd16a"/>`;
  let head = '';
  if (stg === 'ready') head = d.kind === 'flower' ? `<g class="gd-sway"><g transform="translate(0 ${top - hgt})">${flowerHead(pot.out, 7)}</g></g>` : `<g transform="translate(1 ${top - hgt + 6})">${fruitBits('fragole', 0.9)}</g>`;
  else if (f > 0.75) head = `<ellipse cx="0" cy="${top - hgt}" rx="3" ry="4" fill="#7fd16a"/>`;
  return `<path d="M0 ${top} v${-hgt}" stroke="#5fb84a" stroke-width="2"/>${leaves}${head}`;
}
function potMarkup(pot, x, mini) {
  const thirsty = GD.thirsty(pot), ready = pot && pot.ready;
  const wet = pot && !pot.ready && pot.water > 30;
  return `<g transform="translate(${x} ${mini ? 0 : SILL})">
    <ellipse cx="0" cy="0" rx="13" ry="2.4" fill="#000" opacity=".1"/>
    ${plantMarkup(pot)}
    <path d="M-11 -16 h22 l-3 16 h-16z" fill="#e0795a" stroke="#b9573e" stroke-width="1.2"/>
    <rect x="-12.5" y="-18" width="25" height="5" rx="2" fill="#ef8c6c" stroke="#b9573e" stroke-width="1.2"/>
    ${pot ? `<rect x="-10" y="-16.5" width="20" height="2.4" fill="${wet ? '#5a3a26' : '#8a6448'}"/>` : ''}
    ${thirsty ? `<g class="gd-drop"><path d="M14 -34 q-4 6 0 8 q4 -2 0 -8z" fill="#4aa8ff" stroke="#fff" stroke-width="1"/></g>` : ''}
    ${ready ? `<path class="gd-tw" d="M-12 -40 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" fill="#ffe680"/><path class="gd-tw" style="animation-delay:.7s" d="M13 -30 l1 2.5 2.5 1 -2.5 1 -1 2.5 -1 -2.5 -2.5 -1 2.5 -1z" fill="#ffe680"/>` : ''}
  </g>`;
}
const potIcon = (pot) => `<svg viewBox="-24 -54 48 58" aria-hidden="true">${potMarkup(pot, 0, true)}</svg>`;
const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#e8f6ee"/><g transform="translate(20 33) scale(.85)"><path d="M0 -15 v-14" stroke="#5fb84a" stroke-width="2.2"/><path d="M0 -20 q-8 -1 -9 -7 q7 0 9 7z" fill="#7fd16a"/><g transform="translate(0 -29)">${flowerHead('tulipano', 6)}</g><path d="M-11 -16 h22 l-3 16 h-16z" fill="#e0795a"/></g></svg>`;

// ---------- testi ----------
const ago = (h) => h < 1 ? 'meno di un\'ora' : h < 30 ? `circa ${Math.round(h)} ore` : `circa ${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? 'giorno' : 'giorni'}`;
function potText(ui, pot, i) {
  const esc = ui.esc, stg = GD.stageOf(pot);
  if (stg === 'empty') return { title: `Vaso ${i + 1}: vuoto`, sub: 'Pronto per un seme.' };
  const d = GD.SEEDS[pot.seed];
  if (stg === 'wilted') return { title: `${esc(d.label)}: appassita`, sub: 'Troppi giorni senza acqua. Svuotate il vaso e riprovate.' };
  if (stg === 'ready') {
    if (d.kind === 'flower') { const f = GD.FLOWERS[pot.out]; return { title: `${esc(f.label)} ${R.badge(f.rarity)}`, sub: 'È sbocciato! Mette di buonumore finché resta nel vaso. Coglietelo per l\'Erbario.' }; }
    return { title: `${esc(d.label)}: pronte!`, sub: `Si raccolgono: ${Object.entries(d.yield).map(([f, n]) => `${n} ${ui.S.goodOf(f).label.toLowerCase()}`).join(', ')} in dispensa.` };
  }
  const word = { seed: 'appena seminato', sprout: 'germoglio', growing: 'sta crescendo' }[stg];
  const sub = pot.water <= 0 ? `Terra secca: senza acqua non cresce.${pot.dry > 24 ? ' Fate presto!' : ''}` : `Pronto tra ${ago(GD.hoursLeft(pot))} (se non resta a secco).`;
  return { title: `${esc(d.label)}: ${word}`, sub };
}

// ---------- il foglio dell'Orto ----------
function openGarden(ui, msg = '', ok = '') {
  const s = ui.s;
  if (!s) return;
  if (ui.lockGate && ui.lockGate('orto')) return; // livelli (js/ui/levels.js): ancora chiusa, si vede il lucchetto
  if (s.phase !== 'pet' || !s.pet) { ui.openSheet('<h2>L\'orto</h2><p class="muted">L\'orto si apre quando il cucciolo è nato.</p>', 'garden'); return; }
  const g = GD.gardenOf(s), esc = ui.esc, t = ui.now();
  const away = !!s.pet.away;
  const pocket = Object.entries(g.seeds || {}).filter(([, n]) => n > 0);
  const two = GD.togetherToday(s, t);
  const ids = Object.keys(s.players || {});
  const mine = g.wday && g.wday[ui.me.pid] === ui.S.dateKey(t, s.tz);
  const other = ids.find(id => id !== ui.me.pid);
  const twoLine = ids.length < 2 ? ''
    : two ? '<p class="og-two">Oggi l\'avete annaffiato in due: cresce più in fretta.</p>'
      : mine && other ? `<p class="og-two">Oggi hai annaffiato tu. Se lo fa anche ${esc(ui.player(other).name)}, l'orto cresce più in fretta.</p>` : '';
  const rows = g.pots.slice(0, g.potsN || GD.RULES.pots).map((pot, i) => {
    const tx = potText(ui, pot, i), stg = GD.stageOf(pot);
    let acts = '';
    if (away) acts = '<small>È dalla nonna: l\'orto aspetta il suo ritorno.</small>';
    else if (stg === 'empty') {
      acts = st.pick === i
        ? (pocket.length ? `<div class="og-seeds">${pocket.map(([id, n]) => `<button type="button" data-og-plant="${i}" data-seed="${id}">${seedSvg(id)} ${esc(GD.SEEDS[id].label)} ×${n}</button>`).join('')}</div>`
          : `<small>Non avete semi.</small><div class="og-acts"><button type="button" class="btn" data-og-shop="1">Compra i semi</button></div>`)
        : `<div class="og-acts"><button type="button" class="btn" data-og-pick-pot="${i}">Pianta un seme</button></div>`;
    } else if (stg === 'wilted') acts = `<div class="og-acts"><button type="button" class="btn alt" data-og-harvest="${i}">Svuota il vaso</button></div>`;
    else if (stg === 'ready') acts = `<div class="og-acts"><button type="button" class="btn" data-og-harvest="${i}">${GD.SEEDS[pot.seed].kind === 'flower' ? 'Cogli il fiore' : 'Raccogli'}</button></div>`;
    else acts = `<div class="og-acts"><button type="button" class="btn${pot.water >= 80 ? ' alt' : ''}" data-og-water="${i}" ${pot.water >= 80 ? 'disabled' : ''}>${pot.water >= 80 ? 'Terra bagnata' : 'Annaffia'}</button></div>`;
    const bars = pot && !pot.ready && !pot.wilted
      ? `<div class="og-bars"><div class="og-bar"><span>Crescita</span><i><span style="width:${(GD.progressOf(pot) * 100).toFixed(0)}%"></span></i></div>
         <div class="og-bar w${pot.water <= 25 ? ' low' : ''}"><span>Acqua</span><i><span style="width:${Math.max(0, pot.water).toFixed(0)}%"></span></i></div></div>` : '';
    return `<div class="og-pot">${potIcon(pot)}<div><b>${tx.title}</b><small>${tx.sub}</small>${bars}${acts}</div></div>`;
  }).join('');
  const found = Object.keys(g.book || {}).length, total = Object.keys(GD.FLOWERS).length;
  ui.openSheet(`<h2>L'orto sul davanzale</h2>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}${ok ? `<p class="sh-ok">${esc(ok)}</p>` : ''}
    ${twoLine}
    <div class="og-pots">${rows}</div>
    <h3>In tasca</h3>
    ${pocket.length ? `<div class="chips">${pocket.map(([id, n]) => `<span>${esc(GD.SEEDS[id].label)} ×${n}</span>`).join('')}</div>` : '<p class="muted">Nessun seme. Si comprano nel Negozio, reparto Orto.</p>'}
    <div class="row" style="margin-top:10px"><button type="button" class="btn alt" data-og-shop="1">Reparto Orto</button><button type="button" class="btn alt" data-og-herb="1">Erbario ${found}/${total}</button></div>
    <p class="muted" style="margin-top:10px">Le piante crescono in ore vere: annaffiatele una volta al giorno. Dopo tre giorni a secco appassiscono. I fiori sbocciati tengono allegro ${esc(s.pet.name)}.</p>`, 'garden');
  bindGarden(ui);
}

function bindGarden(ui) {
  const B = document.getElementById('sheetBody');
  const on = (sel, fn) => B.querySelectorAll(sel).forEach(b => b.addEventListener('click', () => fn(b)));
  const run = async (b, type, args, done) => {
    b.disabled = true;
    const r = await ui.act(type, args);
    if (!r) { openGarden(ui); return; }
    if (!r.ok) { ui.sfx.no(); openGarden(ui, r.say); return; }
    st.pick = null;
    const said = done ? done(r) : null;
    openGarden(ui, '', said || r.say);
  };
  on('[data-og-pick-pot]', b => { ui.sfx.tap(); st.pick = +b.dataset.ogPickPot; openGarden(ui); });
  on('[data-og-plant]', b => run(b, 'garden.plant', { pot: +b.dataset.ogPlant, seed: b.dataset.seed }, (r) => { ui.sfx.pop(); goToPot(ui, r.pot); ui.setAnim('happy', 1200); }));
  on('[data-og-water]', b => run(b, 'garden.water', { pot: +b.dataset.ogWater }, (r) => { waterFx(ui, r.pot); if (r.both) { ui.hearts(2); ui.sfx.love(); } }));
  on('[data-og-harvest]', b => run(b, 'garden.pick', { pot: +b.dataset.ogHarvest }, (r) => {
    if (r.cleared) return null;
    harvestFx(ui, r);
    return null;
  }));
  on('[data-og-shop]', () => { ui.sfx.tap(); if (ui.openShop) ui.openShop('orto'); });
  on('[data-og-herb]', () => { ui.sfx.tap(); if (ui.guideOpen) ui.guideOpen('erbario'); });
}

// ---------- effetti nella stanza ----------
function goToPot(ui, i) {
  const x = POT_X[i] || 90;
  if (!ui.view.busy) ui.walkTo(Math.max(70, x + 20), 1.4);
}
function waterFx(ui, i) {
  const x = POT_X[i] || 90;
  ui.fxAdd(`<g transform="translate(${x + 18} ${SILL - 52})"><g transform="rotate(-25)"><rect x="-10" y="-6" width="20" height="14" rx="4" fill="#4aa8ff" stroke="${INK}" stroke-width="1.4"/><path d="M-10 -2 l-12 -6" stroke="#4aa8ff" stroke-width="3.5" stroke-linecap="round"/><path d="M10 -4 a6 6 0 0 1 0 10" stroke="${INK}" stroke-width="1.6" fill="none"/></g>
    ${[-26, -22, -18].map((dx, k) => `<circle class="gd-rain" style="animation-delay:${k * 0.15}s" cx="${dx}" cy="4" r="1.6" fill="#4aa8ff"/>`).join('')}</g>`, ui.G.fx, 1400);
  for (let k = 0; k < 6; k++) ui.beep(900 + ui.rand(0, 700), 0.04, 'sine', 0.02, 0.1 + k * 0.12);
  goToPot(ui, i);
  ui.setAnim('happy', 1000);
}
function harvestFx(ui, r) {
  const x = POT_X[r.pot] || 90;
  goToPot(ui, r.pot);
  if (r.flower) {
    const f = GD.FLOWERS[r.flower];
    ui.sparkle(x, SILL - 40, f.color);
    if (R.rank(f.rarity) >= 3) { ui.hearts(3); ui.sfx.love(); ui.toast(`${R.badge(f.rarity)} ${ui.esc(f.label)} nell'Erbario!`, '#ffc23d'); }
    else ui.sfx.happy();
    if (r.coins) ui.coinFx && ui.coinFx(r.coins);
  } else { ui.sparkle(x, SILL - 30, '#7fd16a'); ui.sfx.happy(); }
  ui.setAnim('love', 1400);
}

// Tocco sulla scena: un vaso apre l'orto.
function onStageDown(e) {
  const ui = st.ui;
  if (!ui || !ui.s || !ui.me || e.target.closest('button')) return;
  const s = ui.s, v = ui.view;
  if (v.capture || v.mode !== 'idle' || s.phase !== 'pet' || !s.pet || s.pet.away) return;
  const g = GD.gardenOf(s);
  const pt = ui.svgPoint(e);
  const n = g.potsN || GD.RULES.pots;
  const hit = POT_X.slice(0, n).findIndex(x => Math.abs(pt.x - x) < 16 && pt.y > SILL - 50 && pt.y < SILL + 4);
  if (hit < 0) return;
  e.stopPropagation();
  ui.sfx.tap();
  st.pick = g.pots[hit] ? null : hit;
  openGarden(ui);
}

const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };

// ---------- negozio: reparto Orto ----------
function shopRender(ui) {
  const s = ui.s, A = ui.A, esc = ui.esc, g = GD.gardenOf(s);
  const acorn = `<svg viewBox="0 0 20 22" aria-hidden="true">${A.acornMarkup}</svg>`;
  const t = ui.now();
  const card = (d) => {
    const have = (g.seeds || {})[d.id] || 0, short = d.price - s.coins;
    const btn = have >= GD.RULES.maxSeeds ? '<button type="button" class="btn alt" disabled>Sacchetto pieno</button>'
      : short > 0 ? `<button type="button" class="btn alt" disabled>Mancano ${short}</button>`
        : `<button type="button" class="btn" data-og-buy="${d.id}">Compra</button>`;
    const what = d.kind === 'fruit' ? `Dà ${Object.entries(d.yield).map(([f, n]) => `${n} ${ui.S.goodOf(f).label.toLowerCase()}`).join(', ')}` : d.mystery ? 'Un fiore a sorpresa: a volte rarissimo' : 'Un fiore per l\'Erbario';
    return `<div class="sh-card"><div class="sh-art">${seedSvg(d.id)}</div><b>${esc(d.label)}</b><span>${d.months ? 'di stagione' : (d.hours === 24 ? '1 giorno' : `${Math.round(d.hours / 24 * 10) / 10} giorni`)}</span>
      <small>${what}${have ? ` · in tasca ${have}` : ''} · <span class="sh-price">${d.price} ${acorn}</span></small>${btn}</div>`;
  };
  const potCard = (g.potsN || GD.RULES.pots) < GD.RULES.maxPots
    ? `<div class="sh-card"><div class="sh-art">${potIcon(null)}</div><b>Un vaso in più</b><span>${R.badge(R.UNCOMMON)}</span><small>Il quarto vaso sul davanzale · <span class="sh-price">${GD.RULES.potPrice} ${acorn}</span></small>
       ${s.coins >= GD.RULES.potPrice ? '<button type="button" class="btn" data-og-pot="1">Compra</button>' : `<button type="button" class="btn alt" disabled>Mancano ${GD.RULES.potPrice - s.coins}</button>`}</div>` : '';
  return `<div class="sh-hero">${ICON}<p><b>Orto</b><br><span class="muted">Semi da piantare nei vasi del davanzale. La frutta va in dispensa, i fiori nell'Erbario.</span></p></div>
    <div class="sh-grid">${GD.seedsOnSale(s, t).map(card).join('')}${potCard}</div>
    <button type="button" class="btn alt wide sh-link" data-og-open="1">Apri l'orto</button>`;
}
function shopBind(ui, B, run) {
  B.querySelectorAll('[data-og-buy]').forEach(b => b.addEventListener('click', () => run(b, 'garden.buy', { seed: b.dataset.ogBuy }, (r) => `In tasca: ${ui.esc(GD.SEEDS[r.seed].label)}. Si semina dall'orto!`)));
  B.querySelectorAll('[data-og-pot]').forEach(b => b.addEventListener('click', () => run(b, 'garden.buyPot', {}, () => { ui.redrawRoom(); return 'Un vaso nuovo sul davanzale!'; })));
  B.querySelectorAll('[data-og-open]').forEach(b => b.addEventListener('click', () => { ui.sfx.tap(); ui.closeSheet(); openGarden(ui); }));
}

// ---------- Erbario ----------
function herbarium(ui) {
  const g = GD.gardenOf(ui.s), esc = ui.esc;
  const ids = Object.keys(GD.FLOWERS);
  const cells = ids.map(id => {
    const f = GD.FLOWERS[id], e = g.book[id];
    return e ? `<div>${flowerSvg(id)}<small>${esc(f.label)}${e.n > 1 ? ` ×${e.n}` : ''}</small>${R.badge(f.rarity, { hideCommon: true })}</div>`
      : `<div class="unk">${flowerSvg(id, true)}<small>???</small>${R.badge(f.rarity, { hideCommon: true })}</div>`;
  }).join('');
  return `<h3>Erbario</h3><p class="muted">I fiori colti nell'orto. Quelli rari escono dalla bustina misteriosa; il più raro di tutti solo se l'annaffiate in due, più giorni.</p><div class="og-herb">${cells}</div>`;
}

export default {
  id: 'garden',
  games: [],
  install(ui) {
    st.ui = ui;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    (ui.shopTabs = ui.shopTabs || []).push({ id: 'orto', label: 'Orto', render: shopRender, bind: shopBind });
    ui.openGarden = () => openGarden(ui);
    const stage = document.getElementById('stage');
    if (stage) stage.addEventListener('pointerdown', onStageDown, true);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    if (sheetKind() === 'garden' && !mine) openGarden(ui);
    if (mine) return;
    if (ev.type === 'garden.water') { ui.toastBy(ev.by, r.both ? 'ha annaffiato l\'orto: oggi siete in due!' : 'ha annaffiato l\'orto.'); if (r.both) ui.hearts(2); }
    else if (ev.type === 'garden.plant') ui.toastBy(ev.by, `ha piantato ${GD.SEEDS[r.seed].label.toLowerCase()} nell'orto.`);
    else if (ev.type === 'garden.pick' && r.flower) ui.toastBy(ev.by, `ha colto un fiore: ${ui.esc(GD.FLOWERS[r.flower].label)} ${R.badge(r.rarity)}`);
    else if (ev.type === 'garden.pick' && r.yield) ui.toastBy(ev.by, `ha raccolto dall'orto: la dispensa si riempie.`);
  },
  drawItems(ui) {
    const s = ui.s;
    if (!s || s.phase !== 'pet' || !s.pet || s.pet.away) return '';
    const g = GD.gardenOf(s);
    return `<g class="gd-pots">${g.pots.slice(0, g.potsN || GD.RULES.pots).map((p, i) => potMarkup(p, POT_X[i])).join('')}</g>`;
  },
  frame(ui) {
    const r = performance.now();
    if (r - st.last < 3000) return;
    st.last = r;
    // un fiore appena sbocciato mentre l'app è aperta: lo si annuncia una volta
    const s = ui.s;
    if (!s || !s.garden || !s.pet || s.pet.away) return;
    const ready = s.garden.pots.filter(p => p && p.ready).map(p => `${p.seed}:${p.readyAt}`).join(',');
    if (st.seenReady === null) { st.seenReady = ready; return; }
    if (ready !== st.seenReady) {
      const fresh = ready.split(',').filter(x => x && !st.seenReady.split(',').includes(x));
      st.seenReady = ready;
      if (fresh.length) { ui.toast('Nell\'orto c\'è qualcosa di pronto!', '#7fd16a'); ui.sfx.ding(); }
    }
  },
  diary(ui) { return ui.s && ui.s.garden ? herbarium(ui) : ''; },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const g = GD.gardenOf(s);
    const n = Object.keys(g.book || {}).length;
    return [{ id: 'erbario', label: 'Orto ed Erbario', count: `${n}/${Object.keys(GD.FLOWERS).length} fiori`, icon: ICON, section: 'garden', open: 'orto', openLabel: 'Apri l\'orto', empty: 'Ancora nessun fiore: piantate un seme nell\'orto.' }];
  },
};
