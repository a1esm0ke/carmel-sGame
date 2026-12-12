// Modulo "life": interfaccia di esperienza, livelli e ciclo della vita (regole in js/features/life.js).
// - In alto a sinistra: il livello, con la barretta dell'esperienza. Toccandolo si apre "Crescita".
// - Festa per ogni livello nuovo e per ogni età nuova (una volta su ogni telefono).
// - La sera, da adulto: la richiesta di uscire da solo (scheda in basso). Mentre è fuori: "Chiamalo".
// - Il partner (e, dopo il matrimonio, gli sposi) disegnati nella stanza quando passano a trovarvi.
// - La domanda di matrimonio (servono i due sì) e la scena del matrimonio, con l'uovo lasciato a voi.
// - Diario, Collezioni: "Famiglia e specie" (album delle specie e le case degli sposi).
import * as LF from '../features/life.js';
import * as R from '../rarity.js';
import { roadHtml } from './levels.js';

const INK = '#2b1838';
const st = { ui: null, btn: null, card: null, last: 0, ack: null, cardKey: '', io: null, ioRoot: null };

const CSS = `
.lf-badge { position: absolute; left: 12px; top: 12px; z-index: 3; border: 1px solid #e8cfbe; border-radius: 16px; background: linear-gradient(160deg, #fffdf6, #ffe9db); padding: 7px 11px 8px;
  box-shadow: 0 4px 0 #e1c4b8, 0 8px 18px rgba(58,30,51,.12); min-width: 70px; text-align: left; font: 800 13px/1.1 Nunito, sans-serif; color: #4a304c; }
.lf-badge b { font: 600 16px/1 Fredoka, Nunito, sans-serif; }
.lf-badge .lf-nest { font: 800 11px/1 Nunito, sans-serif; color: #a35b83; }
.lf-badge i { display: block; height: 6px; border-radius: 99px; background: #f2d9d4; margin-top: 5px; overflow: hidden; box-shadow: inset 0 1px 2px rgba(92,53,70,.15); }
.lf-badge i span { display: block; height: 100%; background: linear-gradient(90deg, #bd80b2, #f8a481); border-radius: 99px; }
.lf-badge:active { transform: translateY(2px); }
.lf-card { position: absolute; left: 12px; right: 12px; bottom: 12px; z-index: 4; background: linear-gradient(150deg, #fffcf5, #fff0e6); border-radius: 21px; padding: 13px 15px;
  box-shadow: 0 5px 0 #e4cfc5, 0 12px 25px rgba(58,30,51,.15); border: 1px solid #efded1; animation: lfIn .35s ease-out; }
@keyframes lfIn { from { transform: translateY(14px); opacity: 0; } }
.lf-card b { display: block; font: 600 18px/1.15 Fredoka, Nunito, sans-serif; margin-bottom: 4px; }
.lf-card p { margin: 0 0 10px; font-size: 15px; line-height: 1.35; }
.lf-card .row { display: flex; gap: 8px; }
.lf-card .btn { flex: 1; min-height: 42px; font-size: 15px; }
.lf-big { display: flex; align-items: center; gap: 12px; margin: 4px 0 10px; }
.lf-big .lv { width: 64px; height: 64px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(#be7aa5 var(--p), #f3dedb 0);
  flex: none; }
.lf-big .lv span { width: 50px; height: 50px; border-radius: 50%; background: #fffaf3; display: grid; place-items: center; font: 600 22px/1 Fredoka, Nunito, sans-serif; box-shadow: inset 0 2px 3px rgba(80,45,68,.1); }
.lf-big small { display: block; color: #6b5674; font-weight: 800; }
.lf-bar { height: 11px; border-radius: 99px; background: #f2deda; overflow: hidden; margin: 4px 0 2px; box-shadow: inset 0 2px 3px rgba(80,45,68,.1); }
.lf-bar span { display: block; height: 100%; background: linear-gradient(90deg, #b978ad, #f4a18c); }
.lf-bar.day span { background: #7fd16a; }
.lf-note { color: #6b5674; font-size: 13.5px; font-weight: 700; margin: 2px 0 10px; }
.lf-metro { display: block; width: 100%; height: auto; margin: 6px 0 4px; border-radius: 14px; }
.lf-ages { display: flex; gap: 4px; margin: 6px 0 10px; }
.lf-ages span { flex: 1; text-align: center; font-size: 12px; font-weight: 800; padding: 6px 2px; border-radius: 10px; background: #f5e9e7; color: #94798d; }
.lf-ages span.on { background: #715171; color: #fff; box-shadow: 0 2px 0 #4a304c; }
.lf-ages span.done { background: #efd7db; color: #74516f; }
.lf-album { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.lf-album > div { border: 1px solid #ead8d0; border-radius: 17px; background: linear-gradient(160deg, #fffdf8, #fff0e8); text-align: center; padding: 8px 4px 10px; box-shadow: 0 2px 0 #ead8d0; }
.lf-album > div > svg { width: 64px; height: 64px; display: block; margin: 0 auto; }
.lf-album small { display: block; font-weight: 800; font-size: 12px; line-height: 1.2; }
.lf-album > div.unk { border-style: dashed; }
.lf-homes { display: grid; gap: 8px; }
.lf-home { display: grid; grid-template-columns: 76px 1fr; gap: 10px; align-items: center; border: 1px solid #ead8d0; background: linear-gradient(120deg, #fffdf8, #fff0e8); border-radius: 17px; padding: 9px 10px; box-shadow: 0 2px 0 #ead8d0; }
.lf-home svg { width: 76px; height: 50px; }
.lf-home b { display: block; font: 600 16px/1.15 Fredoka, Nunito, sans-serif; }
.lf-home small { display: block; color: #6b5674; font-weight: 700; font-size: 13px; }
.lf-wed { display: block; width: 100%; height: auto; border-radius: 22px; }
.lf-wed .s1 { animation: lfS1 9s ease-in-out forwards; }
.lf-wed .s2 { opacity: 0; animation: lfS2 9s ease-in-out forwards; }
@keyframes lfS1 { 0%, 45% { opacity: 1; } 55%, 100% { opacity: 0; } }
@keyframes lfS2 { 0%, 50% { opacity: 0; } 62%, 100% { opacity: 1; } }
.lf-wed .bob { animation: lfBob .9s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
.lf-wed .bob2 { animation-delay: .45s; }
@keyframes lfBob { from { transform: translateY(0); } to { transform: translateY(-6px); } }
.lf-wed .cf { animation: lfFall 3s linear infinite; }
@keyframes lfFall { from { transform: translateY(-30px) rotate(0); } to { transform: translateY(320px) rotate(360deg); } }
.lf-wed .egg { animation: lfEgg 1.2s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
@keyframes lfEgg { from { transform: rotate(-6deg); } to { transform: rotate(6deg); } }
.lf-visit { animation: lfBob 1.1s ease-in-out infinite alternate; transform-box: fill-box; transform-origin: 50% 100%; }
`;

// ---------- aiuti ----------
const pet = (ui) => (ui.s && ui.s.phase === 'pet' ? ui.s.pet : null);
const progressOf = (xp) => {
  const lv = LF.levelOf(xp), a = LF.xpFor(lv), b = LF.xpFor(lv + 1);
  return { lv, k: Math.max(0, Math.min(1, ((xp || 0) - a) / (b - a))), left: Math.ceil(b - (xp || 0)) };
};
const hue = (tint) => (tint ? `filter:hue-rotate(${(tint * 55) % 360}deg)` : '');
// Un cucciolo disegnato a piedi (fx, fy) con scala k (coordinate del disegno 0..120, piedi a y=110).
function creature(ui, species, expr, fx, fy, k, tint, cls = '') {
  return `<g transform="translate(${(fx - 60 * k).toFixed(1)} ${(fy - 110 * k).toFixed(1)}) scale(${k})"><g class="${cls}" style="${hue(tint)}">${ui.A.petMarkup(species, expr)}</g></g>`;
}
const fmtDay = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
const fmtTime = (t) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

// ---------- il distintivo del livello ----------
function renderBadge(ui) {
  const b = st.btn, p = pet(ui);
  if (!b) return;
  if (!p || p.away && !p.away.kind) { b.hidden = true; return; }
  const pr = progressOf(p.xp);
  b.hidden = false;
  // con gli sblocchi (tappa 27) conta il livello del nido: se è diverso da quello del cucciolo (un cucciolo nuovo), si vede accanto
  const nest = ui.s.levels ? LF.levelOf((ui.s.life && ui.s.life.nest) || 0) : pr.lv;
  const html = `<b>Liv. ${pr.lv}</b>${nest !== pr.lv ? ` <small class="lf-nest">nido ${nest}</small>` : ''}<i><span style="width:${(pr.k * 100).toFixed(0)}%"></span></i>`;
  if (b.innerHTML !== html) b.innerHTML = html;
  b.setAttribute('aria-label', `Livello ${pr.lv}${nest !== pr.lv ? `, livello del nido ${nest}` : ''}: apri la crescita`);
}

// ---------- il metro: un ritratto per ogni età, all'altezza che aveva ----------
const AGE_ORDER = ['neonato', 'cucciolo', 'adolescente', 'adulto'];
const fmtShort = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
export function growthChart(ui, s, t) {
  const p = s.pet, at = LF.growthOf(s), now = LF.stageKey(s, t), A = ui.A;
  const FL = 146, ink = '#8a7896';
  const ruler = [0, 1, 2, 3, 4, 5, 6].map(i => { const y = FL - i * 20; return `<path d="M10 ${y} h${i % 2 ? 6 : 10}" stroke="${ink}" stroke-width="1.4"/>`; }).join('');
  const cols = AGE_ORDER.map((k, i) => {
    const guess = p.bornAt + [0, 3, LF.RULES.teenDays, LF.RULES.adultDays][i] * ui.S.DAY;
    const cx = 72 + i * 68, when = k === now ? t : at[k] || guess;
    const done = !!at[k] || i <= AGE_ORDER.indexOf(now);
    const sz = ui.S.sizeOf({ pet: p }, when) * 1.02;
    const pet = `<g transform="translate(${(cx - 60 * sz).toFixed(1)} ${(FL - 110 * sz).toFixed(1)}) scale(${sz.toFixed(3)})">`;
    const label = `<text x="${cx}" y="${FL + 13}" text-anchor="middle" font-size="10" font-weight="800" fill="${done ? '#5b3aa8' : '#b9aac4'}">${LF.STAGE_LABEL[k]}</text>`;
    if (!done) return `${pet}<g style="filter:brightness(0)" opacity=".1">${A.petMarkup(p.species, 'neutral', { age: k, form: k === 'adulto' ? p.form : null, plain: true })}</g></g>`
      + `<text x="${cx}" y="${FL - 30}" text-anchor="middle" font-size="18" font-weight="800" fill="#c9b8d6">?</text>${label}`;
    const head = FL - 72 * sz;
    const mark = `<path d="M12 ${head.toFixed(1)} H${(cx - 34 * sz).toFixed(1)}" stroke="#d9b37a" stroke-width="1.6" stroke-dasharray="${k === now ? '0' : '4 3'}"/>`;
    const date = `<text x="${cx}" y="${FL + 24}" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${k === now ? 'oggi' : at[k] ? fmtShort(at[k]) : ''}</text>`;
    return mark + pet + A.petMarkup(p.species, k === now ? 'happy' : 'neutral', { age: k, form: k === 'adulto' ? p.form : null }) + '</g>' + label + date;
  }).join('');
  return `<svg class="lf-metro" viewBox="0 0 330 176" role="img" aria-label="Il metro: quanto è cresciuto">
    <rect x="0" y="0" width="330" height="${FL}" rx="14" fill="#fbf4ff"/><rect x="0" y="${FL}" width="330" height="30" fill="#f3e6d6"/>
    <rect x="6" y="4" width="14" height="${FL - 4}" rx="3" fill="#fff3d6" stroke="#e8cf9e"/>${ruler}${cols}</svg>`;
}

// ---------- la scheda "Crescita" ----------
function openLife(ui) {
  const s = ui.s, p = pet(ui), esc = ui.esc, t = ui.now();
  if (!p) { ui.openSheet('<h2>Crescita</h2><p class="muted">Prima deve nascere.</p>', 'life'); return; }
  const L = LF.viewOf(s), pr = progressOf(p.xp), key = LF.stageKey(s, t);
  const day = L.day && L.day.key === ui.S.dateKey(t, s.tz) ? L.day.xp : 0;
  const order = ['neonato', 'cucciolo', 'adolescente', 'adulto'];
  const ages = order.map((k, i) => `<span class="${k === key ? 'on' : order.indexOf(key) > i ? 'done' : ''}">${LF.STAGE_LABEL[k]}</span>`).join('');
  const nx = LF.nextStage(s, t);
  let next = '';
  if (nx) {
    const bits = [];
    if (nx.days > 0) bits.push(nx.days < 1 ? 'meno di un giorno' : `${Math.ceil(nx.days)} ${Math.ceil(nx.days) === 1 ? 'giorno' : 'giorni'}`);
    if (nx.level > 0) bits.push(`${nx.level} ${nx.level === 1 ? 'livello' : 'livelli'}`);
    next = `<p class="lf-note">${esc(LF.STAGE_LABEL[nx.next])}: ${bits.length ? `mancano ${bits.join(' e ')}.` : 'quasi!'} Servono il tempo e il livello, tutti e due.</p>`;
  }
  let love = '';
  if (p.form) {
    love = `<h3>Da grande</h3><p>Uscite da solo: <b>${L.outings || 0}</b>.${L.lastOut ? ` L'ultima volta: ${esc(L.lastOut.story)}` : ''}</p>`;
    if (L.partner) love += `<p>Si frequenta con <b>${esc(L.partner.name)}</b> (${esc(ui.S.SPECIES[L.partner.species].label)}), da ${fmtDay(L.partner.met)}. È passato a trovarlo ${L.partner.visits || 0} ${L.partner.visits === 1 ? 'volta' : 'volte'}.</p>`;
    else if (pr.lv < LF.RULES.meetLevel) love += `<p class="lf-note">Dal livello ${LF.RULES.meetLevel}, a qualche uscita, potrebbe conoscere qualcuno di speciale.</p>`;
    else love += '<p class="lf-note">Quando esce da solo, a volte, si guarda intorno…</p>';
  } else love = '<p class="lf-note">Da grande, la sera, chiederà di uscire da solo. E chissà chi incontrerà.</p>';
  const nest = LF.levelOf(L.nest);
  let road = '';
  try { road = roadHtml(ui); } catch (err) { console.error(err); } // la strada degli sblocchi (js/ui/levels.js)
  ui.openSheet(`<h2>Crescita</h2>
    <div class="lf-big"><div class="lv" style="--p:${(pr.k * 100).toFixed(0)}%"><span>${pr.lv}</span></div>
      <div><b style="font:600 20px/1.1 Fredoka,Nunito,sans-serif">${esc(p.name)}</b><small>${esc(LF.STAGE_LABEL[key])} · ${esc(LF.titleOf(pr.lv))}</small><small>Ancora ${pr.left} punti per il livello ${pr.lv + 1}</small></div></div>
    <div class="lf-bar"><span style="width:${(pr.k * 100).toFixed(0)}%"></span></div>
    <h3>Le età</h3>${growthChart(ui, s, t)}<div class="lf-ages">${ages}</div>${next}
    <h3>Esperienza di oggi</h3>
    <div class="lf-bar day"><span style="width:${Math.min(100, day / LF.RULES.daySoft * 100).toFixed(0)}%"></span></div>
    <p class="lf-note">${day >= LF.RULES.dayHard ? 'Per oggi basta: domani si ricomincia.' : day >= LF.RULES.daySoft ? 'Oggi avete già fatto tanto: da qui in poi conta meno.' : 'Ogni cura, gioco, piatto o passeggiata dà esperienza. Se lo fate tutti e due nello stesso giorno, vale di più.'}</p>
    ${love}
    <h3>Il nido</h3><p>Livello del nido: <b>${nest}</b>. Somma l'esperienza di tutti i vostri cuccioli e non si azzera mai${road ? ': con i livelli del nido si aprono le cose nuove.' : '.'}</p>
    <div class="row" style="margin-top:8px"><button type="button" class="btn alt" data-guide-open="famiglia">Famiglia e specie</button></div>${road}`, 'life');
}

// ---------- le schede in basso: uscire, sposarsi ----------
function renderCard(ui) {
  const s = ui.s, p = pet(ui);
  const L = s && s.life;
  let key = '', html = '';
  if (p && !p.away && L && ui.me && s.players[ui.me.pid]) {
    if (L.proposal && L.partner) {
      const mine = L.proposal.yes && L.proposal.yes[ui.me.pid];
      key = `prop:${L.proposal.at}:${mine ? 1 : 0}`;
      html = mine
        ? `<b>Hai detto sì</b><p>${ui.esc(p.name)} e ${ui.esc(L.partner.name)} aspettano anche l'altro sì.</p>`
        : `<b>${ui.esc(p.name)} ha una domanda</b><p>Vorrebbe sposare ${ui.esc(L.partner.name)}. Andrebbero a vivere insieme, e vi lascerebbero un uovo da accudire. Date la vostra benedizione?</p>
           <div class="row"><button type="button" class="btn alt" data-lf-bless="0">Non ancora</button><button type="button" class="btn" data-lf-bless="1">Sì!</button></div>`;
    } else if (L.ask && ui.now() < L.ask.until) {
      key = `ask:${L.ask.at}`;
      html = `<b>Posso uscire stasera?</b><p>${ui.esc(p.name)} è davanti alla porta: vorrebbe fare un giro da solo. Torna in un paio d'ore.</p>
        <div class="row"><button type="button" class="btn alt" data-lf-ask="0">Stasera no</button><button type="button" class="btn" data-lf-ask="1">Vai pure!</button></div>`;
    }
  }
  if (key === st.cardKey && (key || !st.card)) return;
  st.cardKey = key;
  if (st.card) { st.card.remove(); st.card = null; }
  if (!key) return;
  const el = document.createElement('div');
  el.className = 'lf-card';
  el.innerHTML = html;
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.querySelectorAll('[data-lf-ask]').forEach(b => b.addEventListener('click', async () => {
    ui.sfx.tap();
    const r = await ui.act('life.answer', { yes: b.dataset.lfAsk === '1' });
    if (r && r.ok) { ui.react(r); if (r.yes) ui.sfx.happy(); }
  }));
  el.querySelectorAll('[data-lf-bless]').forEach(b => b.addEventListener('click', async () => {
    ui.sfx.tap();
    const r = await ui.act('life.bless', { yes: b.dataset.lfBless === '1' });
    if (r && r.ok) { if (r.step === 'waiting') { ui.hearts(2); ui.sfx.love(); } st.cardKey = ''; }
  }));
  document.getElementById('stage').appendChild(el);
  st.card = el;
}

// ---------- il matrimonio ----------
function weddingScene(ui, w) {
  const esc = ui.esc;
  const conf = Array.from({ length: 26 }, (_, i) => `<rect class="cf" x="${(i * 37) % 320}" y="${-20 - (i * 13) % 60}" width="6" height="9" rx="2" fill="${['#ff8fb0', '#ffc23d', '#8a5cf6', '#7fd16a', '#5fb8ff'][i % 5]}" style="animation-delay:${(i % 7) * 0.35}s"/>`).join('');
  const arch = `<path d="M70 230 V120 a90 90 0 0 1 180 0 V230" fill="none" stroke="#7fb85a" stroke-width="8"/>${Array.from({ length: 14 }, (_, i) => { const a = Math.PI * (i / 13); return `<circle cx="${(160 - 90 * Math.cos(a)).toFixed(0)}" cy="${(120 - 90 * Math.sin(a)).toFixed(0)}" r="8" fill="${i % 2 ? '#ffb3c5' : '#fff'}"/>`; }).join('')}`;
  const svg = `<svg class="lf-wed" viewBox="0 0 320 300" aria-hidden="true">
    <defs><linearGradient id="lfSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd3e0"/><stop offset="1" stop-color="#fff4e6"/></linearGradient></defs>
    <rect width="320" height="300" fill="url(#lfSky)"/><rect y="230" width="320" height="70" fill="#9bd38a"/>
    <g class="s1">${arch}
      ${creature(ui, w.species, 'love', 125, 236, 0.85, 0, 'bob')}${creature(ui, w.partner.species, 'love', 198, 236, 0.85, w.partner.tint, 'bob bob2')}
      <path d="M160 92 C150 82 136 92 160 110 C184 92 170 82 160 92Z" fill="#ff4d7a"/>
      <text x="160" y="276" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="22" fill="${INK}">Viva gli sposi!</text>${conf}</g>
    <g class="s2"><path d="M96 150 L160 100 L224 150Z" fill="#e0795a"/><rect x="106" y="150" width="108" height="82" fill="#fff4e6" stroke="#e0c9a0" stroke-width="3"/>
      <rect x="148" y="186" width="26" height="46" rx="4" fill="#c98a4a"/><rect x="118" y="164" width="24" height="20" rx="3" fill="#bfe4ff"/><rect x="180" y="164" width="24" height="20" rx="3" fill="#bfe4ff"/>
      ${creature(ui, w.species, 'happy', 130, 186, 0.22, 0)}${creature(ui, w.partner.species, 'happy', 192, 186, 0.22, w.partner.tint)}
      <g class="egg"><ellipse cx="160" cy="250" rx="14" ry="17" fill="#fff4dc" stroke="#e0c9a0" stroke-width="2"/><path d="M151 246 q9 -5 18 0" stroke="#ff8fb0" stroke-width="3" fill="none"/></g>
      <text x="160" y="290" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="15" fill="${INK}">Hanno preso casa. E vi hanno lasciato un uovo.</text></g>
  </svg>`;
  ui.openSheet(`<h2>${esc(w.name)} e ${esc(w.partner.name)}</h2>${svg}
    <p style="margin-top:10px">Si sono sposati e sono andati a vivere insieme. «Ci fate da babysitter? Noi stiamo sistemando casa.» Ogni tanto passeranno a trovarvi.</p>
    <div class="row"><button type="button" class="btn wide" id="lfWedOk">Ci pensiamo noi!</button></div>`, 'wedding', true);
  [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => ui.beep(f, 0.18, 'triangle', 0.05, i * 0.16));
  document.getElementById('lfWedOk').addEventListener('click', () => { ui.sfx.love(); ui.closeSheet(); });
}

// ---------- Diario: famiglia e specie ----------
// I disegni dell'album arrivano man mano che si vedono (prima venivano tutti insieme, 20 cuccioli interi: il foglio si
// apriva lento su iPhone) e restano in memoria per le aperture dopo. data-lf-art = "specie|nato/visto/ignoto".
const ART = new Map();
function artOf(ui, sp, kind) {
  const k = `${sp}|${kind}`;
  if (!ART.has(k)) {
    ART.set(k, kind === 'born' ? ui.A.petMarkup(sp, 'happy')
      : kind === 'seen' ? `<g opacity=".55">${ui.A.petMarkup(sp, 'neutral')}</g>`
        : `<g style="filter:brightness(0)" opacity=".18">${ui.A.petMarkup(sp, 'neutral', { plain: true })}</g>`);
  }
  return ART.get(k);
}
function fillArt(ui, el) {
  const [sp, kind] = String(el.dataset.lfArt || '').split('|');
  delete el.dataset.lfArt;
  if (ui.S.SPECIES[sp]) el.innerHTML = artOf(ui, sp, kind);
}
// Dopo che il foglio è sullo schermo: ogni disegno quando la sua casella arriva in vista (con un po' di anticipo).
function hydrateAlbum(ui) {
  const els = document.querySelectorAll('#sheet [data-lf-art]');
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { els.forEach(el => fillArt(ui, el)); return; }
  // Si misura dentro il riquadro che scorre (.panel del foglio): così l'anticipo vale anche per le caselle più in basso.
  const root = els[0].closest('.panel');
  if (!st.io || st.ioRoot !== root) {
    if (st.io) st.io.disconnect();
    st.ioRoot = root;
    st.io = new IntersectionObserver((list) => {
      for (const x of list) if (x.isIntersecting) { st.io.unobserve(x.target); fillArt(st.ui, x.target); }
    }, { root, rootMargin: '160px 0px' });
  }
  st.io.disconnect(); // le caselle di un'apertura vecchia non servono più
  els.forEach(el => st.io.observe(el));
}
function album(ui) {
  const s = ui.s, L = LF.viewOf(s), esc = ui.esc;
  const pic = (sp, kind) => `<svg viewBox="0 0 120 120" aria-hidden="true" data-lf-art="${sp}|${kind}"></svg>`;
  const cells = Object.values(ui.S.SPECIES).map(sp => {
    const e = L.species[sp.id];
    if (e && e.n > 0) return `<div data-cd-sp="${sp.id}">${pic(sp.id, 'born')}<small>${esc(sp.label)}</small>${R.badge(sp.rarity, { hideCommon: true })}<small style="color:#6b5674">${e.n === 1 ? 'nato 1' : `nati ${e.n}`}</small></div>`;
    if (e) return `<div data-cd-sp="${sp.id}">${pic(sp.id, 'seen')}<small>${esc(sp.label)}</small><small style="color:#6b5674">visto, non ancora nato</small></div>`;
    return `<div class="unk" data-cd-sp="${sp.id}" data-cd-unk="1">${pic(sp.id, 'unk')}<small>???</small>${R.badge(sp.rarity, { hideCommon: true })}</div>`;
  }).join('');
  requestAnimationFrame(() => hydrateAlbum(ui));
  const homes = L.homes.length ? `<div class="lf-homes">${L.homes.map(h => `<div class="lf-home"><svg viewBox="0 0 160 105" aria-hidden="true">${creature(ui, h.species, 'happy', 50, 100, 0.8, 0)}${creature(ui, h.partner.species, 'happy', 112, 100, 0.8, h.partner.tint)}</svg>
      <div><b>${esc(h.name)} e ${esc(h.partner.name)}</b><small>Sposati il ${fmtDay(h.since)}. ${h.gen > 1 ? `${h.gen}ª generazione, ` : ''}livello ${h.level}.${h.visits ? ` Sono passati a trovarvi ${h.visits} ${h.visits === 1 ? 'volta' : 'volte'}.` : ''}</small></div></div>`).join('')}</div>`
    : '<p class="muted">Quando il vostro cucciolo si sposerà, andrà a vivere con chi ama: qui ci sarà la loro casa.</p>';
  return `<h3>Album delle specie</h3><p class="muted">Ogni specie nata nel vostro nido si sblocca qui. Quelle viste addosso a un partner restano a metà. Tenete premuta una specie per vedere la sua carta.</p><div class="lf-album">${cells}</div>
    <h3>Le loro case</h3>${homes}`;
}

// ---------- celebrazioni (una volta per telefono) ----------
function checkCelebrations(ui) {
  const s = ui.s, p = pet(ui);
  if (!s || !ui.me) return;
  const key = `nido.life.ack.${ui.me.code}`;
  if (st.ack === null) st.ack = ui.store.get(key) || {};
  const a = st.ack;
  const W = s.life && s.life.wedding;
  if (W && a.wed !== W.at) {
    a.wed = W.at; ui.store.set(key, a);
    if (ui.now() - W.at < 3 * ui.S.DAY) weddingScene(ui, W);
    return;
  }
  if (!p || p.away) return;
  const lv = LF.levelOf(p.xp), stage = LF.stageKey(s, ui.now());
  const me = `${p.bornAt}`;
  if (!a.pet || a.pet !== me) { a.pet = me; a.lv = lv; a.stage = stage; ui.store.set(key, a); return; }
  if (lv > a.lv) {
    const from = a.lv; a.lv = lv; ui.store.set(key, a);
    ui.sparkle(ui.view.x, ui.petBase() - 110, '#8a5cf6');
    ui.star && ui.star(ui.view.x, ui.petBase() - 130);
    [659, 880, 1175].forEach((f, i) => ui.beep(f, 0.14, 'triangle', 0.05, i * 0.11));
    const newTitle = Math.floor(lv / 10) > Math.floor(from / 10);
    ui.toast(`${ui.esc(p.name)} è al livello ${lv}!${newTitle ? ` Nuovo titolo: ${ui.esc(LF.titleOf(lv))}.` : ''}`, '#8a5cf6');
    return;
  }
  if (stage !== a.stage) {
    a.stage = stage; ui.store.set(key, a);
    if (stage === 'adolescente' || stage === 'cucciolo') {
      ui.hearts(3);
      ui.toast(stage === 'adolescente' ? `${ui.esc(p.name)} è diventato un adolescente! Un po' di broncio in più, un po' di indipendenza.` : `${ui.esc(p.name)} non è più un neonato: ora è un cucciolo!`, '#8a5cf6');
    }
  }
}

export default {
  id: 'life',
  games: [],
  awayKinds: ['solo'],
  awayHint(ui) {
    const p = pet(ui);
    return p && p.away ? `È uscito da solo, torna verso le ${fmtTime(p.away.until)}` : '';
  },
  awayButton(ui) {
    return { label: 'Chiamalo', run: async (u) => { const r = await u.act('life.call', {}); if (r && r.ok) u.sfx.tap(); } };
  },
  install(ui) {
    st.ui = ui;
    const el = document.createElement('style');
    el.textContent = CSS;
    document.head.appendChild(el);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'lf-badge';
    b.hidden = true;
    b.addEventListener('click', () => { ui.sfx.tap(); openLife(ui); });
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    document.getElementById('stage').appendChild(b);
    st.btn = b;
    ui.openLife = () => openLife(ui);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    st.cardKey = '';
    if (mine) return;
    if (ev.type === 'life.answer') ui.toastBy(ev.by, r.yes ? `ha lasciato uscire ${ui.s.pet ? ui.esc(ui.s.pet.name) : 'il cucciolo'} da solo.` : 'ha detto che stasera si resta a casa.');
    else if (ev.type === 'life.bless' && r.step === 'waiting') ui.toastBy(ev.by, 'ha dato la benedizione: manca solo la tua.');
    else if (ev.type === 'life.call') ui.toastBy(ev.by, 'lo ha chiamato a casa.');
  },
  drawItems(ui) {
    const s = ui.s, p = pet(ui);
    if (!p || p.away) return '';
    const L = s.life;
    if (!L) return '';
    const F = ui.FLOOR + 4;
    let out = '';
    if (L.visit && L.partner && ui.now() < L.visit.until) {
      out += creature(ui, L.partner.species, 'happy', 318, F, 1.05, L.partner.tint, 'lf-visit')
        + '<path class="lf-visit" d="M318 352 C311 345 300 352 318 366 C336 352 325 345 318 352Z" fill="#ff4d7a" opacity=".85"/>';
    }
    if (L.homeVisit && L.homes[L.homeVisit.i] && ui.now() < L.homeVisit.until) {
      const h = L.homes[L.homeVisit.i];
      out += creature(ui, h.species, 'happy', 292, F, 0.95, 0, 'lf-visit') + creature(ui, h.partner.species, 'love', 346, F, 0.9, h.partner.tint, 'lf-visit');
    }
    return out;
  },
  frame(ui) {
    const r = performance.now();
    if (r - st.last < 700) return;
    st.last = r;
    renderBadge(ui);
    renderCard(ui);
    checkCelebrations(ui);
  },
  diary(ui) { return ui.s ? album(ui) : ''; },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const n = LF.unlocked(s), tot = Object.keys(ui.S.SPECIES).length;
    const icon = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#f3e8ff"/><g transform="translate(4 6) scale(.27)">${ui.A.petMarkup(s.pet.species, 'happy', { age: ui.petAge, plain: true })}</g></svg>`;
    return [{ id: 'famiglia', label: 'Famiglia e specie', count: `${n}/${tot} specie`, icon, section: 'life', open: 'livello', openLabel: 'Apri la crescita' }];
  },
};
