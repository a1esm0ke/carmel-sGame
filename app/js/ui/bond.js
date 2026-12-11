// Modulo "bond": interfaccia dei livelli di legame e delle generazioni.
// - Ti segue (50): quando non ha niente da fare va dove hai toccato l'ultima volta e ti guarda.
// - Regalo del mattino (80): arriva come toast alla prima visita (lo decide il server, onVisit).
// - Nomignolo (100): si sceglie nel Diario; il cucciolo lo usa nei saluti (callName).
// - Generazioni: l'uovo nel giardino (due sì), il nonno che resta in stanza, il segno di famiglia sul piccolo.
import { LEVELS, NICK_IDEAS, levelOf, nickOf, eldersOf, offerOf, cleanNick } from '../features/bond.js';
import { TRICKS } from '../features/tricks.js';

const INK = '#2b1838';
const SHORT = ['', 'Ti segue', 'Regalo', 'Nomignolo'];

const CSS = `
.bd-offer { position: absolute; left: 12px; top: 64px; z-index: 3; display: flex; align-items: center; gap: 6px;
  background: #fff; color: ${INK}; border: 0; border-radius: 99px; padding: 5px 12px 5px 6px; font: 800 14px Nunito, sans-serif;
  box-shadow: 0 4px 0 rgba(43,24,56,.14); animation: bd-bob 2.4s ease-in-out infinite; max-width: 60%; }
.bd-offer[hidden] { display: none; }
.bd-offer svg { width: 30px; height: 30px; flex: none; }
.bd-offer:active { transform: scale(.95); }
@keyframes bd-bob { 50% { transform: translateY(-3px); } }
.bd-path { background: #fff7fa; border-radius: 16px; padding: 10px 12px 12px; margin: 8px 0; border: 2px solid #ffe1e8; }
.bd-who { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
.bd-who b { font-family: Fredoka, sans-serif; font-size: 17px; color: var(--c); }
.bd-who span { font-weight: 800; font-size: 14px; color: #8a7894; }
.bd-track { position: relative; height: 12px; border-radius: 9px; background: #f1e6ee; margin: 14px 10px 26px; }
.bd-track > i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 9px; background: var(--c); opacity: .85; }
.bd-node { position: absolute; top: 50%; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%;
  background: #fff; border: 3px solid #e3d4df; display: grid; place-items: center; }
.bd-node svg { width: 12px; height: 12px; }
.bd-node.on { background: var(--c); border-color: var(--c); }
.bd-node.faded { background: #fff; border-color: var(--c); }
.bd-node small { position: absolute; top: 22px; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: 11px; font-weight: 800; color: #8a7894; }
.bd-node.on small, .bd-node.faded small { color: ${INK}; }
.bd-path p { margin: 0; font-size: 14px; }
.bd-nick { display: flex; gap: 8px; margin-top: 8px; }
.bd-nick input { flex: 1; margin: 0; min-width: 0; }
.bd-ideas { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.bd-ideas button { border: 0; background: #ffe1e8; color: ${INK}; border-radius: 99px; padding: 5px 11px; font: 800 14px Nunito, sans-serif; }
.bd-ideas button:active { transform: scale(.95); }
.bd-card { background: #fffaf0; border: 2px dashed #f0c98a; border-radius: 18px; padding: 12px; margin: 8px 0; text-align: center; }
.bd-card svg.egg { width: 72px; height: 72px; }
.bd-yes { display: flex; justify-content: center; gap: 6px; flex-wrap: wrap; margin: 8px 0; }
.bd-yes span { border-radius: 99px; padding: 3px 10px; font-weight: 800; font-size: 14px; background: #f1e6ee; }
.bd-yes span.ok { background: var(--c); color: #fff; }
.bd-fam { list-style: none; padding: 0; margin: 6px 0; }
.bd-fam li { display: flex; align-items: center; gap: 10px; padding: 4px 0; }
.bd-fam li + li { border-top: 1px dashed #eadbe5; }
.bd-fam svg { width: 44px; height: 44px; flex: none; }
.bd-fam small { display: block; color: #8a7894; font-weight: 700; }
.bd-gen { font-family: Fredoka, sans-serif; font-weight: 600; color: #e23d78; font-size: 13px; }
.bd-hop { animation: bd-hop .45s ease-in-out 2; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes bd-hop { 50% { transform: translateY(-10px) scaleY(1.04); } }
`;

// ---------- disegni ----------

// Il segno di famiglia, centrato in 0,0 (circa 12px).
export function markSvg(mark, color) {
  const st = `fill="${color}" stroke="#fff" stroke-width="1.4" paint-order="stroke" stroke-linejoin="round"`;
  switch (mark) {
    case 'cuore': return `<path transform="scale(.72)" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" ${st}/>`;
    case 'luna': return `<path d="M1.5 -6 A6 6 0 1 0 6 2.8 A4.8 4.8 0 0 1 1.5 -6Z" ${st}/>`;
    case 'fiore': return `<g ${st}>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(Math.cos(a * Math.PI / 180) * 3.4).toFixed(2)}" cy="${(Math.sin(a * Math.PI / 180) * 3.4).toFixed(2)}" r="2.6"/>`).join('')}</g><circle r="1.8" fill="#fff6dc"/>`;
    case 'goccia': return `<path d="M0 -6.5 C3 -2.5 4.8 0 4.8 2 A4.8 4.8 0 0 1 -4.8 2 C-4.8 0 -3 -2.5 0 -6.5Z" ${st}/>`;
    default: return `<path d="M0 -6.5 L1.9 -2 6.5 -1.9 2.9 1.1 4 5.6 0 3.1 -4 5.6 -2.9 1.1 -6.5 -1.9 -1.9 -2Z" ${st}/>`;
  }
}
const markOn = (traits) => (traits && traits.mark ? `<g transform="translate(84 47)">${markSvg(traits.mark, traits.tint || '#ffc23d')}</g>` : '');

// Il dettaglio da nonno: sopracciglia bianche e occhiali tondi (coordinate del cucciolo 0..120).
const NONNO = `<g class="bd-nonno">
  <path d="M35 54 q9 -7 19 -2" stroke="#f4eff6" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M85 54 q-9 -7 -19 -2" stroke="#f4eff6" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M35 54 q9 -7 19 -2 M85 54 q-9 -7 -19 -2" stroke="#cfc6d6" stroke-width="1.2" fill="none" stroke-linecap="round"/>
  <circle cx="45" cy="66" r="11" fill="#fff" fill-opacity=".2" stroke="${INK}" stroke-width="2.6"/>
  <circle cx="75" cy="66" r="11" fill="#fff" fill-opacity=".2" stroke="${INK}" stroke-width="2.6"/>
  <path d="M56 65 q4 -3.5 8 0" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
  <path d="M34 64 l-11 -4 M86 64 l11 -4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M39 60 l5 -3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/>
</g>`;

function elderMarkup(A, e, expr) {
  return `${A.petMarkup(e.species, expr, { form: e.form, clean: 100 })}${NONNO}${markOn(e.traits)}`;
}
const eggIcon = (A, species) => `<svg class="egg" viewBox="0 0 120 120" aria-hidden="true">${A.eggMarkup(species || 'briciola', 0, true, '#ffc23d')}</svg>`;
const OFFER_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><ellipse cx="20" cy="33" rx="14" ry="3.5" fill="#5fb84a" opacity=".5"/><path d="M20 7 C29 7 32 20 32 25 C32 31.5 27 35 20 35 C13 35 8 31.5 8 25 C8 20 11 7 20 7Z" fill="#fff6e6" stroke="#f0c98a" stroke-width="2"/><circle cx="16" cy="18" r="2" fill="#ff8fa8"/><circle cx="24" cy="25" r="2.4" fill="#ff8fa8"/><path d="M5 32 q4 -8 9 -2 M35 32 q-4 -8 -9 -2" stroke="#4f9a3a" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>`;
const CHECK = '<svg viewBox="0 0 12 12"><path d="M2.5 6.5 l2.3 2.3 4.7 -5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ---------- stato dell'interfaccia (non salvato) ----------
const st = {
  tap: null, nextFollow: 0, celebrated: {}, slots: [], hop: {}, happy: {}, nextPlay: 0,
  pill: null, pillShown: false, sheetOpen: false,
};

function petHome(ui) {
  const s = ui.s;
  return !!(s && s.phase === 'pet' && s.pet && !s.pet.away);
}
function idleOk(ui) {
  const v = ui.view;
  return petHome(ui) && !ui.s.pet.asleep && v.mode === 'idle' && !v.busy && !v.capture && !v.ball && !v.bowl;
}
const sheetHidden = () => { const el = document.getElementById('sheet'); return !el || el.hidden; };
const sheetKind = () => { const el = document.getElementById('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };

// Dove stanno seduti i nonni (al massimo tre): sul tappeto a sinistra, vicino alla cuccia, davanti.
function elderSlots(ui) {
  const shown = eldersOf(ui.s).slice(-3).reverse();
  const bed = ui.HM.bedSpot(ui.HM.layoutOf(ui.s));
  const right = bed.x > 195;
  const base = [
    { x: right ? 58 : 332, y: ui.FLOOR + 10, k: 0.9 },
    { x: right ? 346 : 44, y: ui.FLOOR + 30, k: 0.78 },
    { x: right ? 136 : 254, y: ui.FLOOR + 58, k: 0.66 },
  ];
  return shown.map((e, i) => ({ e, ...base[i], i }));
}

// ---------- il nonno: tocchi, battute, giochi col piccolo ----------

function elderLines(ui, e) {
  const s = ui.s, little = s.pet ? s.pet.name : null;
  const lines = [
    'Ai miei tempi le zampette erano grandi così!',
    'Mi riposo un pochino, ma vi tengo d\'occhio.',
    'Siete proprio una bella famiglia.',
    'Una coccola anche al nonno? Grazie…',
    'Chi va piano va sano e va lontano.',
  ];
  if (little) lines.push(`${little} cresce bene, sono fiero di lui.`, `Da piccolo ero vivace come ${little}.`);
  else if (s.phase === 'egg') lines.push('Scaldatelo bene, quell\'uovo: tocca a voi due.', 'Sento che si muove, là dentro!');
  if (e.fav && ui.S.FOODS[e.fav]) lines.push(`Il mio cibo preferito? ${ui.S.FOODS[e.fav].label}, sempre.`);
  const tr = (e.tricks || []).map(id => TRICKS.find(x => x.id === id)).filter(Boolean);
  if (tr.length) lines.push(`Sapete che so fare ${tr[0].label}? Me l'avete insegnato voi.`);
  return lines;
}

function wrap(text, max = 26) {
  const out = [];
  let cur = '';
  for (const w of text.split(' ')) {
    if ((cur + ' ' + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
  }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}
function elderSay(ui, slot, text, ms = 3200) {
  const lines = wrap(text);
  const w = Math.min(230, Math.max(...lines.map(l => l.length)) * 7.4 + 22), h = lines.length * 17 + 14;
  const top = slot.y - 104 * slot.k - h - 6;
  const x = ui.clampN(slot.x - w / 2, 6, 384 - w);
  const tail = ui.clampN(slot.x, x + 14, x + w - 14);
  const txt = lines.map((l, i) => `<text x="${(x + w / 2).toFixed(1)}" y="${(top + 22 + i * 17).toFixed(1)}" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="13.5" fill="${INK}">${ui.esc(l)}</text>`).join('');
  ui.fxAdd(`<g class="fx-pop" style="animation-duration:.25s"><rect x="${x.toFixed(1)}" y="${top.toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="14" fill="#fff" stroke="#eadbe5" stroke-width="1.5"/>
    <path d="M${(tail - 7).toFixed(1)} ${(top + h - 0.5).toFixed(1)} l7 8 l7 -8z" fill="#fff"/>${txt}</g>`, ui.G.fx2, ms);
}
function elderHop(ui, slot, happyMs = 2200) {
  const r = performance.now();
  st.hop[slot.i] = r + 900;
  st.happy[slot.i] = r + happyMs;
}
function tapElder(ui, slot) {
  ui.sfx.tap();
  elderHop(ui, slot);
  const lines = elderLines(ui, slot.e);
  elderSay(ui, slot, lines[Math.floor(Math.random() * lines.length)]);
  const k = slot.k;
  ui.fxAdd(`<g transform="translate(${slot.x + 20} ${slot.y - 96 * k}) scale(1.1)"><path class="fx-up" d="${ui.A.heartPath}" fill="#ff8fa8"/></g>`, ui.G.fx2, 1200);
}

// Ogni tanto il piccolo va a trovare il nonno: un saltello a testa, qualche cuore.
function playWithElder(ui) {
  const slots = elderSlots(ui);
  if (!slots.length) return;
  const slot = slots[Math.floor(Math.random() * slots.length)];
  const v = ui.view;
  const side = slot.x < 195 ? 1 : -1;
  v.nextIdle = performance.now() + 9000;
  ui.walkTo(slot.x + side * (70 + 40 * slot.k), 90, () => {
    if (!idleOk(ui)) return;
    v.look = { x: slot.x, y: slot.y - 60 * slot.k }; v.lookUntil = performance.now() + 2200;
    elderHop(ui, slot, 2600);
    ui.setAnim('happy', 1600);
    setTimeout(() => { ui.hearts(1, '#ff8fa8'); ui.sfx.happy(); }, 300);
    const lines = ['Bravo, piccolo!', 'Facciamo a chi salta più in alto?', 'Vieni qui, che ti racconto una storia.', 'Ah, che energia!'];
    elderSay(ui, slot, lines[Math.floor(Math.random() * lines.length)], 2600);
  });
}

// ---------- livelli: festa sul telefono ----------

function celebrate(ui, n) {
  const pid = ui.me.pid, color = ui.player(pid).color, L = LEVELS[n - 1];
  st.celebrated[n] = true;
  const name = ui.callName(pid);
  const lines = ['', `${name}, da oggi ti seguo ovunque!`, `${name}, domattina ho una sorpresa per te!`, `${name}, ti voglio dare un nomignolo! Sceglilo nel Diario.`];
  ui.sfx.love();
  ui.setAnim('love', 2200);
  ui.hearts(7, color);
  const k = ui.petScale(ui.now()), base = ui.petBase();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    setTimeout(() => ui.star(ui.view.x + Math.cos(a) * 70 * k, base - 60 * k + Math.sin(a) * 60 * k, color), 200 + i * 70);
  }
  setTimeout(() => ui.say(lines[n], 3600), 500);
  ui.toast(`Livello di legame: <b>${ui.esc(L.label)}</b>`, color);
  ui.act('bond.seen', { n }, true);
}

// ---------- foglio dell'uovo nel giardino ----------

function offerHtml(ui) {
  const s = ui.s, o = offerOf(s);
  if (!o || !s.pet) return '';
  const pet = ui.esc(s.pet.name);
  const yes = Object.keys(s.players).map(pid => {
    const p = ui.player(pid), ok = !!o.yes[pid];
    return `<span class="${ok ? 'ok' : ''}" style="--c:${p.color}">${ui.esc(p.name)}: ${ok ? 'sì' : 'ci pensa'}</span>`;
  }).join('');
  const mine = !!o.yes[ui.me.pid];
  const other = ui.partnerId();
  return `<div class="bd-card">
    ${eggIcon(ui.A, s.pet.species)}
    <p><b>${pet} ha trovato un uovo nel giardino…</b> Lo guarda, poi guarda voi.</p>
    <p>Se lo accogliete, ${pet} diventa il nonno di casa: resta qui con voi, tranquillo, senza più fame né sonno da curare, e gioca con il piccolo. Dall'uovo nascerà suo figlio, con il segno di famiglia e qualcosa di lui.</p>
    <p class="muted">Decidete insieme: serve il sì di tutti e due. Se non è il momento, l'uovo resta nascosto e magari tornerà più avanti.</p>
    <div class="bd-yes">${yes}</div>
    <div class="row" style="justify-content:center">
      ${mine ? `<button type="button" class="btn" disabled>Aspettiamo ${other ? ui.esc(ui.player(other).name) : 'l\'altro'}</button>` : '<button type="button" class="btn" data-bd-accept>Sì, accogliamolo</button>'}
      <button type="button" class="btn alt" data-bd-decline>Non ancora</button>
    </div>
  </div>`;
}
function openOffer(ui) {
  const h = offerHtml(ui);
  if (!h) return;
  ui.openSheet(`<h2>Un uovo nel giardino</h2>${h}`, 'bond');
}

// ---------- diario ----------

function pathHtml(ui, pid) {
  const s = ui.s, p = ui.player(pid), L = levelOf(s, pid), mine = pid === ui.me.pid;
  const bond = Math.round(L.bond ?? 0);
  const nodes = LEVELS.map(x => {
    const cls = L.cur >= x.n ? 'on' : L.max >= x.n ? 'faded' : '';
    return `<span class="bd-node ${cls}" style="left:${x.at}%">${L.cur >= x.n ? CHECK : ''}<small>${SHORT[x.n]}</small></span>`;
  }).join('');
  const got = LEVELS.filter(x => L.max >= x.n).map(x => x.label);
  let note;
  if (L.next) note = `${got.length ? `Sbloccato: ${got.join(', ')}. ` : ''}Prossimo, a ${L.next.at}: <b>${ui.esc(L.next.label)}</b>. ${ui.esc(L.next.text)}`;
  else note = `Tutto sbloccato: ${got.join(', ')}.`;
  if (L.dropped) note += ` <span class="muted">Il legame si è un po' affievolito, ma quello che avete conquistato resta: ${mine ? 'passa a coccolarlo' : 'una coccola e torna su'}.</span>`;
  const nick = nickOf(s, pid);
  let nickPart = '';
  if (nick) nickPart = `<p style="margin-top:6px">${ui.esc(s.pet.name)} ${mine ? 'ti chiama' : `chiama ${ui.esc(p.name)}`} <b>«${ui.esc(nick)}»</b>.</p>`;
  if (mine && L.max >= 3) {
    nickPart += `<div class="bd-nick"><input type="text" id="bdNick" maxlength="16" placeholder="Il tuo nomignolo" value="${nick ? ui.esc(nick) : ''}"><button type="button" class="btn alt" data-bd-nick>Salva</button></div>
      <div class="bd-ideas">${NICK_IDEAS.map(n => `<button type="button" data-bd-idea="${ui.esc(n)}">${ui.esc(n)}</button>`).join('')}</div>`;
  }
  return `<div class="bd-path" style="--c:${p.color}">
    <div class="bd-who"><b>${ui.esc(p.name)}</b><span>${bond} su 100</span></div>
    <div class="bd-track"><i style="width:${Math.min(100, bond)}%"></i>${nodes}</div>
    <p>${note}</p>${nickPart}</div>`;
}

function familyHtml(ui) {
  const s = ui.s, A = ui.A, S = ui.S;
  const elders = eldersOf(s);
  if (!elders.length) return '';
  const shown = new Set(elders.slice(-3));
  const rows = elders.map(e => {
    const sp = S.SPECIES[e.species] ? S.SPECIES[e.species].label : '';
    const form = e.form && S.FORMS[e.form] ? `, ${S.FORMS[e.form].label.toLowerCase()}` : '';
    const where = shown.has(e) ? 'Il nonno di casa: si riposa in stanza' : 'In pensione dalla nonna, vi manda i saluti';
    const extra = [];
    if (e.fav && S.FOODS[e.fav]) extra.push(`adora ${S.FOODS[e.fav].the}`);
    if (e.tricks && e.tricks.length) extra.push(`sa fare ${e.tricks.map(id => (TRICKS.find(x => x.id === id) || { label: id }).label).join(', ')}`);
    return `<li><svg viewBox="0 0 120 120" aria-hidden="true">${elderMarkup(A, e, 'happy')}</svg><span><span class="bd-gen">${e.gen}ª generazione</span><br><b>${ui.esc(e.name)}</b>, ${sp}${form}<small>${where}${extra.length ? `. ${ui.esc(extra.join(', '))}` : ''}.</small></span></li>`;
  });
  const p = s.pet;
  if (p) {
    const g = (p.family && p.family.gen) || elders.length + 1;
    rows.push(`<li><svg viewBox="0 0 120 120" aria-hidden="true">${A.petMarkup(p.species, 'happy', { form: p.form, age: ui.petAge })}${markOn(p.family)}</svg><span><span class="bd-gen">${g}ª generazione</span><br><b>${ui.esc(p.name)}</b>${p.family ? `, figlio di ${ui.esc(p.family.from)}` : ''}<small>Adesso, con voi.</small></span></li>`);
  }
  return `<h3>Famiglia</h3><ul class="bd-fam">${rows.join('')}</ul>`;
}

function refresh(ui) {
  const k = sheetKind();
  if (k === 'bond') { if (offerOf(ui.s)) openOffer(ui); else ui.closeSheet(); }
}

async function onClick(ui, e) {
  const t = e.target.closest && e.target.closest('[data-bd-accept],[data-bd-decline],[data-bd-nick],[data-bd-idea],[data-bd-offer]');
  if (!t || !ui.s || !ui.me) return;
  ui.sfx.tap();
  if (t.hasAttribute('data-bd-offer')) { openOffer(ui); return; }
  if (t.hasAttribute('data-bd-idea')) {
    const inp = document.getElementById('bdNick');
    if (inp) { inp.value = t.dataset.bdIdea; inp.focus(); }
    return;
  }
  if (t.hasAttribute('data-bd-nick')) {
    const inp = document.getElementById('bdNick');
    const name = cleanNick(inp ? inp.value : '');
    t.disabled = true;
    const r = await ui.act('bond.nickname', { name });
    t.disabled = false;
    if (r) { ui.closeSheet(); ui.react(r); if (r.ok && r.nick) ui.hearts(4, ui.player(ui.me.pid).color); }
    return;
  }
  const accept = t.hasAttribute('data-bd-accept');
  t.disabled = true;
  const r = await ui.act(accept ? 'bond.accept' : 'bond.decline', {});
  if (!r) { t.disabled = false; return; }
  if (r.step === 'done') { ui.closeSheet(); ui.redrawRoom(); ui.sfx.hatch(); ui.toast(ui.esc(r.say), ui.player(ui.me.pid).color); return; }
  if (r.step === 'waiting') { ui.sfx.happy(); openOffer(ui); ui.toast('Il tuo sì è arrivato. Ora tocca all\'altro.', ui.player(ui.me.pid).color); return; }
  ui.closeSheet();
  ui.react(r);
}

export default {
  id: 'bond',
  games: [],
  install(ui) {
    const el = document.createElement('style');
    el.id = 'bd-style';
    el.textContent = CSS;
    document.head.appendChild(el);
    const stage = document.getElementById('stage');
    if (!stage) return;
    st.pill = document.createElement('button');
    st.pill.type = 'button';
    st.pill.className = 'bd-offer';
    st.pill.hidden = true;
    st.pill.setAttribute('data-bd-offer', '');
    st.pill.innerHTML = `${OFFER_ICON}<span>Un uovo nel giardino…</span>`;
    stage.appendChild(st.pill);
    document.addEventListener('click', (e) => { onClick(ui, e); });
    stage.addEventListener('pointerdown', (e) => {
      const s = ui.s, v = ui.view;
      if (!s || !ui.me || (e.target.closest && e.target.closest('button')) || v.capture || v.mode !== 'idle') return;
      const pt = ui.svgPoint(e);
      for (const sl of st.slots) {
        if (pt.x > sl.x - 50 * sl.k && pt.x < sl.x + 50 * sl.k && pt.y > sl.y - 100 * sl.k && pt.y < sl.y + 4) { tapElder(ui, sl); return; }
      }
      if (s.phase === 'pet') st.tap = { x: pt.x, y: pt.y, at: performance.now() };
    });
  },
  callName(ui, pid) { return ui.s ? nickOf(ui.s, pid) : null; },
  onEvent(ev, ui, mine) {
    const s = ui.s, r = ev.result || {};
    if (!s || !r.ok) { refresh(ui); return; }
    const pet = s.pet ? ui.esc(s.pet.name) : 'Il cucciolo';
    const who = ui.player(ev.by), name = `<b>${ui.esc(who.name)}</b>`;
    if (ev.type === 'bond.seen' && !mine) {
      const txt = ['', `${pet} ora segue ${name} ovunque`, `${pet} prepara un regalo del mattino per ${name}`, `${pet} vuole dare un nomignolo a ${name}`][r.n];
      if (txt) { ui.toast(txt, who.color); ui.sfx.ding(); }
    } else if (ev.type === 'bond.accept' && !mine) {
      if (r.step === 'waiting') { ui.toast(`${name} ha detto di sì all'uovo del giardino`, who.color); ui.sfx.ding(); }
      if (r.step === 'done') { ui.toast(`${ui.esc(r.elder)} è diventato il nonno di casa`, who.color); ui.sfx.hatch(); ui.redrawRoom(); }
    } else if (ev.type === 'bond.decline' && !mine) {
      ui.toastBy(ev.by, 'ha detto "non ancora" all\'uovo del giardino');
    } else if (ev.type === 'bond.nickname' && !mine && r.nick) {
      ui.toast(`${name} ora per ${pet} è «${ui.esc(r.nick)}»`, who.color);
    }
    refresh(ui);
  },
  petOverlay(ui, p) { return p && p.family ? markOn(p.family) : ''; },
  drawItems(ui) {
    const s = ui.s;
    let out = '';
    if (offerOf(s) && petHome(ui)) {
      // l'uovo trovato, appoggiato fuori dalla finestra
      out += `<g transform="translate(150 196) scale(.2)">${ui.A.eggMarkup(s.pet.species, 0, true, '#ffc23d')}</g>`;
    }
    const slots = elderSlots(ui);
    st.slots = slots;
    if (!slots.length) return out;
    const r = performance.now(), h = ui.S.hourOf(ui.now(), s.tz);
    const dark = !!(s.pet && s.pet.lightsOff && !s.pet.away);
    const night = h >= 22 || h < 7;
    for (const sl of slots) {
      const hop = (st.hop[sl.i] || 0) > r, happy = (st.happy[sl.i] || 0) > r;
      const expr = happy ? 'happy' : (dark || night) ? 'sleep' : 'neutral';
      out += `<g transform="translate(${(sl.x - 60 * sl.k).toFixed(1)} ${(sl.y - 110 * sl.k).toFixed(1)}) scale(${sl.k})"><g class="${hop ? 'bd-hop' : ''}">${elderMarkup(ui.A, sl.e, expr)}</g></g>`;
    }
    return out;
  },
  frame(ui) {
    const s = ui.s, r = performance.now();
    if (!s || !ui.me) return;
    // la pastiglia dell'uovo nel giardino
    const showPill = !!(offerOf(s) && petHome(ui));
    if (st.pill && showPill !== st.pillShown) { st.pillShown = showPill; st.pill.hidden = !showPill; }
    if (!petHome(ui)) return;
    const pid = ui.me.pid, L = levelOf(s, pid);
    // un livello nuovo da festeggiare
    if (L.max > L.ack && !st.celebrated[L.max] && idleOk(ui) && sheetHidden()) { celebrate(ui, L.max); return; }
    if (!idleOk(ui)) return;
    // Ti segue: va dove hai toccato e ti guarda
    if (L.max >= 1 && st.tap && r - st.tap.at < 90e3 && r > st.nextFollow) {
      st.nextFollow = r + ui.rand(14000, 26000);
      if (Math.random() < 0.6 && Math.abs(st.tap.x - ui.view.x) > 30) {
        const tap = st.tap, v = ui.view;
        v.nextIdle = r + 7000;
        ui.walkTo(tap.x, 85, () => {
          v.look = { x: v.x, y: 620 }; v.lookUntil = performance.now() + 2400;
          if (Math.random() < 0.5) { ui.setAnim('happy', 1200); ui.hearts(1, ui.player(pid).color); }
        });
        return;
      }
    }
    // il piccolo gioca col nonno
    if (eldersOf(s).length) {
      if (!st.nextPlay) st.nextPlay = r + ui.rand(20000, 40000);
      else if (r > st.nextPlay) { st.nextPlay = r + ui.rand(35000, 70000); if (r - ((st.tap && st.tap.at) || 0) > 8000) playWithElder(ui); }
    }
  },
  diary(ui) {
    const s = ui.s;
    if (!s || !s.pet || !ui.me) return '';
    const paths = Object.keys(s.players).map(pid => pathHtml(ui, pid)).join('');
    return `<h3>Il vostro legame</h3>
      <p class="muted">Più vi prendete cura di ${ui.esc(s.pet.name)}, più si affeziona a ciascuno di voi. Quello che sbloccate resta.</p>
      ${paths}${offerHtml(ui)}${familyHtml(ui)}`;
  },
};
