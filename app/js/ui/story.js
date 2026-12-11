// Modulo "story": l'interfaccia della storia a capitoli (tappa 24). Regole in js/features/story.js,
// contratto in js/features/story.md. Le scene dei capitoli (e le carte 'storia:<n>') sono in js/ui/cards.js.
// - Nella stanza: un pulsante rotondo (la mappa arrotolata) nella colonna a destra, con un pallino quando c'è
//   un capitolo nuovo da leggere, un premio da ritirare o una festa non ancora vista su questo telefono.
// - Il foglio "La mappa del Paese di Nido": una pergamena in SVG con il sentiero e le 8 tappe. I capitoli finiti
//   sono a colori, quello in corso è uno schizzo a matita, quelli chiusi sono strappi di nebbia. Il vostro cucciolo,
//   piccolo, aspetta sulla tappa di adesso.
// - Il capitolo: la scena animata, le pagine da sfogliare (tocco o scorrimento), i 3 passi con chi li ha fatti
//   (il colore del giocatore) e il suggerimento per quelli che mancano. Chiuso: "Si apre tra 3 giorni".
// - La festa: il pezzo di mappa vola al suo posto, poi la carta esclusiva (openCatalogCard).
// Batteria: niente animazioni quando il foglio è chiuso (il foglio nascosto non anima; frame() lavora ogni 700 ms).
import * as SR from '../features/story.js';
import * as CD from './cards.js';

const INK = '#2b1838';
const st = {
  ui: null, btn: null, shown: null, top: null, last: 0, key: '', bootAt: 0,
  view: 'map', n: 1, page: 0, flying: 0, busy: false, pop: null, popTimer: null, local: null, localKey: '', swipe: null,
};

// ---------- lettura difensiva delle regole ----------
const has = (k) => typeof SR[k] === 'function';
function chapters() {
  const L = Array.isArray(SR.CHAPTERS) ? SR.CHAPTERS : [];
  return L.slice().sort((a, b) => (a.n || 0) - (b.n || 0));
}
const chapterOf = (n) => chapters().find(c => c.n === n) || null;
const TOTAL = () => chapters().length || 8;
function stateOf(ui, n) {
  const empty = { locked: true, unlockAt: 0, steps: [], complete: false, claimed: false };
  if (!ui.s || !has('chapterState')) return empty;
  try { return { ...empty, ...(SR.chapterState(ui.s, ui.now(), n) || {}) }; } catch (err) { console.error(err); return empty; }
}
function currentN(ui) {
  if (!ui.s) return 1;
  let c = null;
  try { c = has('current') ? SR.current(ui.s, ui.now()) : null; } catch (err) { console.error(err); }
  const n = typeof c === 'number' ? c : c && (c.n || c.chapter);
  if (n && chapterOf(n)) return n;
  for (const ch of chapters()) { const x = stateOf(ui, ch.n); if (!x.locked && !x.complete) return ch.n; }
  const open = chapters().filter(ch => !stateOf(ui, ch.n).locked);
  return open.length ? open[open.length - 1].n : 1;
}
// Le novità per me: [{ n, kind: 'nuovo' | 'premio' | 'festa' }] (unseenFor delle regole).
function unseenItems(ui) {
  if (!ui.s || !ui.me || !has('unseenFor')) return [];
  let u = null;
  try { u = SR.unseenFor(ui.s, ui.me.pid); } catch (err) { console.error(err); return []; }
  return (Array.isArray(u) ? u : []).filter(x => x && chapterOf(x.n));
}
const unseenList = (ui, kind = 'nuovo') => unseenItems(ui).filter(x => x.kind === kind).map(x => x.n);
const petOk = (s) => !!(s && s.phase === 'pet' && s.pet);
const started = (ui) => petOk(ui.s) && chapters().length > 0;

// ---------- i testi ----------
function names(ui) {
  const s = ui.s, me = ui.me ? ui.me.pid : null;
  const ids = Object.keys((s && s.players) || {});
  const a = me && s.players[me] ? me : ids[0];
  const b = ids.find(id => id !== a) || null;
  const nm = (pid) => (pid && s.players[pid] ? s.players[pid].name : '');
  return { a: nm(a), b: nm(b), pet: s && s.pet ? s.pet.name : 'il cucciolo' };
}
// Un testo delle regole: stringa (con {pet} {a} {b} {voi}) o funzione (s, pid) → stringa.
function textOf(ui, x) {
  if (x == null) return '';
  let t = x;
  if (typeof t === 'function') { try { t = t(ui.s, ui.me && ui.me.pid); } catch (err) { console.error(err); t = ''; } }
  if (t && typeof t === 'object') t = t.text || '';
  if (has('fill')) { try { return SR.fill(ui.s, String(t)); } catch (err) { console.error(err); } }
  const N = names(ui);
  return String(t).replace(/\{pet\}/g, N.pet).replace(/\{a\}/g, N.a).replace(/\{b\}/g, N.b || N.a).replace(/\{noi\}/g, N.b ? `${N.a} e ${N.b}` : N.a);
}
const pagesOf = (ui, ch) => {
  if (ch && has('pagesOf')) { try { return SR.pagesOf(ui.s, ch.n).filter(Boolean); } catch (err) { console.error(err); } }
  let p = ch && ch.pages;
  if (typeof p === 'function') { try { p = p(ui.s, ui.me && ui.me.pid); } catch (err) { console.error(err); p = []; } }
  return (Array.isArray(p) ? p : []).map(x => textOf(ui, x)).filter(Boolean);
};
const titleOf = (ui, ch) => textOf(ui, ch && (ch.title || ch.titolo)) || `Capitolo ${ch ? ch.n : ''}`;
const placeOf = (ui, ch) => textOf(ui, ch && (ch.place || ch.luogo));
function dayDiff(ui, a, b) {
  const s = ui.s, dk = (t) => Date.parse(`${ui.S.dateKey(t, s.tz)}T00:00:00Z`);
  return Math.round((dk(b) - dk(a)) / 86400000);
}
// "Si apre tra 3 giorni" / "Prima finite il capitolo 2"
function lockText(ui, n, x) {
  const t = ui.now();
  const prevOpen = x.needs != null ? !!x.needs : n > 1 && !stateOf(ui, n - 1).complete;
  const d = typeof x.days === 'number' ? x.days : x.unlockAt && x.unlockAt > t ? dayDiff(ui, t, x.unlockAt) : 0;
  const when = d <= 0 ? '' : d === 1 ? 'Si apre domani' : `Si apre tra ${d} giorni`;
  if (prevOpen && n > 1) {
    const pt = titleOf(ui, chapterOf(n - 1));
    return { big: when || `Prima finite il capitolo ${n - 1}`, small: when ? `E prima finite il capitolo ${n - 1}, «${pt}».` : `«${pt}» vi aspetta: quando è finito, si apre questo.` };
  }
  return { big: when || 'Si apre presto', small: 'Un capitolo nuovo ogni settimana. Senza fretta: vi aspetta.' };
}

// ---------- memoria di questo telefono ----------
function local(ui) {
  const key = ui.me ? `nido.story.v1.${ui.me.code}.${ui.me.pid}` : '';
  if (st.local && st.localKey === key) return st.local;
  const v = (key && ui.store && ui.store.get(key)) || {};
  st.local = { cel: v.cel || {}, pop: v.pop || {}, page: v.page || {} };
  st.localKey = key;
  return st.local;
}
function saveLocal(ui) { if (st.localKey && st.local && ui.store) ui.store.set(st.localKey, st.local); }

// La festa ancora da fare su questo telefono: il capitolo ritirato più recente non festeggiato.
// I capitoli più vecchi (es. telefono nuovo) si segnano come festeggiati senza festa.
// (unseenFor dà 'festa' finché story.read non la segna: story.read con l'ultimo n le segna tutte.)
function pendingCelebration(ui) {
  const L = local(ui);
  const list = unseenList(ui, 'festa');
  const last = list.length ? Math.max(...list) : 0;
  return last && !L.cel[last] ? last : 0;
}
function claimable(ui) {
  for (const ch of chapters()) { const x = stateOf(ui, ch.n); if (x.complete && !x.claimed && !x.locked) return ch.n; }
  return 0;
}
function needsDot(ui) {
  if (!started(ui)) return false;
  return unseenList(ui, 'nuovo').length > 0 || claimable(ui) > 0 || pendingCelebration(ui) > 0;
}

// ---------- disegni ----------
const K = `stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"`;
const HEART = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="${c}"/>`;
const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <path d="M7 11 L15 8 L25 11 L33 8 V29 L25 32 L15 29 L7 32Z" fill="#f6e3b4" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>
  <path d="M15 8 V29 M25 11 V32" stroke="#c9a46a" stroke-width="1.4"/>
  <path d="M10 26 Q14 18 19 21 T27 15" stroke="#e8507a" stroke-width="1.8" stroke-dasharray="2.2 2.4" fill="none" stroke-linecap="round"/>
  <path d="M26 12 l4 4 M30 12 l-4 4" stroke="#e8507a" stroke-width="2.2" stroke-linecap="round"/></svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#fff1d6"/>${ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;

// Le 8 tappe sulla pergamena (viewBox 0 0 360 520): s = il segnaposto sul sentiero, v = il disegnino.
const MW = 360, MH = 520;
const STOPS = {
  1: { s: [120, 470], v: [252, 462] }, 2: { s: [240, 408], v: [96, 398] }, 3: { s: [118, 342], v: [258, 336] }, 4: { s: [244, 278], v: [98, 270] },
  5: { s: [116, 214], v: [258, 206] }, 6: { s: [242, 150], v: [100, 146] }, 7: { s: [120, 90], v: [256, 86] }, 8: { s: [228, 34], v: [100, 34] },
};
// i confini tra i pezzi: y medio tra due tappe, con lo strappo (sempre uguale)
const BOUND = [MH + 10, 438, 374, 310, 246, 182, 120, 62, -10];
function edgePts(k) {
  const y = BOUND[k];
  if (k === 0 || k === 8) return [[-10, y], [MW + 10, y]];
  const pts = [];
  for (let i = 0; i <= 14; i++) {
    const x = -10 + i * (MW + 20) / 14;
    const j = ((i * 37 + k * 91) % 13) / 13 - 0.5; // pseudo-casuale fisso
    pts.push([+x.toFixed(1), +(y + j * 14 + (i % 2 ? 4 : -4)).toFixed(1)]);
  }
  return pts;
}
const piecePath = (n) => { const lo = edgePts(n - 1), hi = edgePts(n).slice().reverse(); return `M${[...lo, ...hi].map(p => p.join(' ')).join(' L')}Z`; };
const edgeLine = (k) => `M${edgePts(k).map(p => p.join(' ')).join(' L')}`;

const tree = (x, y, s = 1, c = '#8fcf7a') => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-1.5" y="-2" width="3" height="8" fill="#8a5a3a"/><circle cy="-7" r="7" fill="${c}" ${K}/><circle cx="-2" cy="-9" r="2" fill="#fff" opacity=".35"/></g>`;
const tuftM = (x, y) => `<path d="M${x - 5} ${y} q1 -6 -1 -9 q4 4 5 9 q0 -7 2 -10 q1 6 0 10 q2 -5 5 -7 q-2 4 -2 7" stroke="#9a8a5a" stroke-width="1.1" fill="none" stroke-linecap="round"/>`;
const wave = (x, y) => `<path d="M${x} ${y} q5 -4 10 0 t10 0" stroke="#7fb8d8" stroke-width="1.4" fill="none" stroke-linecap="round"/>`;
const mount = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-16 0 L-4 -18 L2 -10 L8 -16 L18 0Z" fill="#e6d0a4" ${K}/><path d="M-4 -18 L-8 -12 L-4 -13 L-1 -11Z" fill="#fff"/></g>`;
const DECO = [
  tree(24, 500), tree(42, 512, 0.8), tree(330, 500, 0.9, '#a8d88a'), tuftM(196, 506), tuftM(60, 440), tree(318, 420, 0.9), tree(176, 380, 0.7),
  wave(20, 360), wave(36, 372), wave(316, 300), tree(178, 300, 0.8, '#a8d88a'), tuftM(330, 256), tuftM(180, 236), tree(24, 230, 0.8),
  mount(30, 174, 0.9), mount(318, 120, 0.8), tree(176, 118, 0.7), tuftM(30, 100), wave(170, 60), wave(186, 70), tree(326, 30, 0.7),
].join('');
// la rosa dei venti, in alto a sinistra (sul pezzo 8)
const COMPASS = `<g transform="translate(36 30)"><circle r="15" fill="#fff6e0" ${K}/><path d="M0 -13 L4 0 L0 13 L-4 0Z" fill="#e8507a" ${K}/><path d="M-13 0 L0 -3 L13 0 L0 3Z" fill="#c9a46a"/><circle r="2" fill="${INK}"/>
  <text y="-17" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="8" fill="${INK}">N</text></g>`;

// i disegnini delle tappe (centrati in 0,0, circa 84x64)
const VIG = {
  1: `<ellipse cy="22" rx="30" ry="5" fill="#000" opacity=".08"/><rect x="-20" y="-4" width="40" height="26" rx="3" fill="#fff6f8" ${K}/><path d="M-26 -2 L0 -24 L26 -2Z" fill="#ff8fa8" ${K}/>
    <rect x="-6" y="8" width="12" height="14" rx="2" fill="#c98a4a" ${K}/><rect x="-16" y="2" width="7" height="7" rx="1.5" fill="#ffe9a8" ${K}/><rect x="9" y="2" width="7" height="7" rx="1.5" fill="#ffe9a8" ${K}/>${HEART(0, -10, 0.45, '#fff')}
    <g transform="translate(22 18) rotate(-10)"><path d="M0 0 L12 -2 L11 5 L8 3 L6 7 L3 4 L0 6Z" fill="#f6e3b4" ${K}/></g>`,
  2: `${tree(-18, 14, 1.6, '#6fbf56')}${tree(16, 10, 1.9, '#5fae4a')}${tree(0, 20, 1.3, '#8fd06a')}<g transform="translate(22 2) scale(.42)"><ellipse rx="13" ry="15" fill="#b98a5a"/><circle cx="-5" cy="-6" r="5" fill="#fff"/><circle cx="5" cy="-6" r="5" fill="#fff"/><circle cx="-5" cy="-6" r="2.4" fill="${INK}"/><circle cx="5" cy="-6" r="2.4" fill="${INK}"/></g>
    <path d="M-30 -10 q4 -3 8 0 t8 0" stroke="#8a7a9a" stroke-width="1.3" fill="none" stroke-linecap="round"/><g transform="translate(-26 24)"><path d="M-3 0 Q-4 -5 -2 -7 H2 Q4 -5 3 0Z" fill="#fff4e0"/><path d="M-8 -6 Q-7 -14 0 -14 Q7 -14 8 -6Z" fill="#ff5a5a" ${K}/></g>`,
  3: `<ellipse cy="10" rx="36" ry="14" fill="#8fc8f0" ${K}/><path d="M-14 8 h12 M4 14 h14" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8"/><circle cx="18" cy="-18" r="7" fill="#fff4c9" ${K}/>
    <path d="M-34 6 q-2 -12 0 -20 M-30 8 q1 -10 4 -16" stroke="#4f7a3a" stroke-width="1.8" fill="none" stroke-linecap="round"/>${[[-16, -14], [-4, -22], [6, -8], [30, -4]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#fff59a" opacity=".45"/><circle cx="${x}" cy="${y}" r="1.6" fill="#ffd34d"/>`).join('')}`,
  4: `<rect x="-24" y="-8" width="48" height="30" rx="3" fill="#fff0d6" ${K}/><path d="M-28 -8 H28 L24 2 H-24Z" fill="#e8504a" ${K}/>${[0, 2, 4].map(i => `<path d="M${-24 + i * 9.6 + 4.8} -8 h4.8 l-.6 10 h-4.8Z" fill="#fff"/>`).join('')}
    <rect x="-6" y="8" width="12" height="14" rx="2" fill="#c98a4a" ${K}/><rect x="10" y="-20" width="7" height="12" fill="#c8664a" ${K}/><path d="M13 -24 q-4 -4 0 -8 q4 -4 0 -8" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/>
    <g transform="translate(-14 -18)"><ellipse rx="10" ry="5.6" fill="#d08a3a" ${K}/><path d="M-4 -2 l3 -2 M2 -2 l3 -2" stroke="#a0602a" stroke-width="1.2" stroke-linecap="round"/></g>`,
  5: `<path d="M-38 -18 Q0 -4 38 -18" stroke="#6b4a2a" stroke-width="1" fill="none"/>${[-30, -15, 0, 15, 30].map((x, i) => `<path d="M${x - 4} ${-16 + Math.abs(x) * -0.08 + 6} h8 l-4 7Z" fill="${['#ff6b8b', '#ffd34d', '#8fd3ff', '#9dffb0', '#c59dff'][i]}"/>`).join('')}
    ${[[-18, '#ff8fb0'], [18, '#8fd3ff']].map(([x, c]) => `<g transform="translate(${x} 12)"><rect x="-14" y="-2" width="28" height="14" fill="#c0905a" ${K}/><path d="M-17 -12 H17 L19 -4 H-19Z" fill="${c}" ${K}/><path d="M-9 -12 h6 l1 8 h-6Z M3 -12 h6 l1 8 h-6Z" fill="#fff"/><circle cx="-6" cy="-5" r="0" fill="none"/></g>`).join('')}
    <g fill="#ff6b8b"><circle cx="-24" cy="6" r="3"/><circle cx="-18" cy="5" r="3"/></g><g fill="#ffd34d"><circle cx="-12" cy="6" r="3"/></g>`,
  6: `<path d="M-40 22 Q-6 -16 40 22Z" fill="#9fd88a" ${K}/><g transform="translate(6 -4)"><path d="M-4 0 L-2.4 -20 H2.4 L4 0Z" fill="#fff6ea" ${K}/>${[0, 90, 180, 270].map(a => `<path d="M0 -20 L-2 -34 L2 -35 L2.6 -20Z" fill="#ffe1e8" stroke="${INK}" stroke-width=".9" transform="rotate(${a + 20} 0 -20)"/>`).join('')}</g>
    <g transform="translate(-24 -22) scale(.6)"><path d="M0 -18 L12 0 L0 22 L-12 0Z" fill="#ff6b8b" ${K}/><path d="M0 -18 L12 0 L0 0Z M0 0 L-12 0 L0 22Z" fill="#ffd34d"/><path d="M0 22 q6 10 0 20 q-6 10 0 20" stroke="${INK}" stroke-width="1.6" fill="none"/></g>
    <path d="M18 -26 q8 -3 16 0 M22 -16 q6 -2 12 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  7: `<path d="M-38 22 Q-36 -18 -10 -26 Q12 -32 30 -12 Q40 2 38 22Z" fill="#b8a8c8" ${K}/><path d="M-14 22 V8 Q-14 -8 2 -8 Q18 -8 18 8 V22Z" fill="#2a1c52" ${K}/>
    <g transform="translate(-26 22) scale(.5)"><path d="M-10 0 L-12 -20 L-6 -34 L0 -20 L-2 0Z" fill="#6ae0e0" ${K}/><path d="M-2 0 L0 -26 L6 -44 L12 -26 L10 0Z" fill="#a0fff0" ${K}/></g>
    <g transform="translate(28 22) scale(.4)"><path d="M-2 0 L0 -26 L6 -44 L12 -26 L10 0Z" fill="#d08aff" ${K}/></g><path transform="translate(2 4)" d="M0 -5 L1.4 -1.4 L5 -1.4 L2.2 1 L3.2 4.6 L0 2.4 L-3.2 4.6 L-2.2 1 L-5 -1.4 L-1.4 -1.4Z" fill="#ffe680"/>`,
  8: `<g opacity=".7">${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5; return `<path d="M0 -6 L${(Math.cos(a) * 34).toFixed(1)} ${(-6 + Math.sin(a) * 30).toFixed(1)} L${(Math.cos(a + 0.22) * 34).toFixed(1)} ${(-6 + Math.sin(a + 0.22) * 30).toFixed(1)}Z" fill="#ffe680"/>`; }).join('')}</g>
    <path d="M-30 6 Q-28 26 0 27 Q28 26 30 6 Q0 16 -30 6Z" fill="#b07a44" ${K}/><path d="M-26 12 Q0 22 26 12 M-22 18 Q0 26 22 18" stroke="#8a5a2a" stroke-width="1.4" fill="none"/>
    <rect x="-16" y="-6" width="32" height="16" rx="3" fill="#b8702a" ${K}/><path d="M-16 -6 L-14 -20 Q0 -24 14 -20 L16 -6Z" fill="#9a5a20" ${K}/><path d="M-16 1 h32" stroke="#e0a52a" stroke-width="2.4"/>${HEART(0, -12, 0.7, '#ff4d7a')}`,
};
// il segnaposto della tappa
function marker(n, kind) {
  const [x, y] = STOPS[n].s;
  if (kind === 'done') return `<g transform="translate(${x} ${y})"><circle r="12" fill="#ffc23d" ${K}/><path d="M-5 0 l3.4 3.6 L6 -4" stroke="${INK}" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  if (kind === 'now') return `<g transform="translate(${x} ${y})"><circle class="sr-ring" r="15" fill="none" stroke="#ff4d7a" stroke-width="2.4"/><circle r="12" fill="#fff" ${K}/><text y="4.5" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="13" fill="#e23d78">${n}</text></g>`;
  if (kind === 'ready') return `<g transform="translate(${x} ${y})"><circle class="sr-ring" r="15" fill="none" stroke="#ffc23d" stroke-width="3"/><circle r="12" fill="#fff3c2" ${K}/><path d="M0 -6 l1.8 3.7 4 .6 -2.9 2.8 .7 4 -3.6 -1.9 -3.6 1.9 .7 -4 -2.9 -2.8 4 -.6z" fill="#ffc23d" stroke="${INK}" stroke-width="1"/></g>`;
  return `<g transform="translate(${x} ${y})"><circle r="11" fill="#e9e2ec" stroke="#a89cb0" stroke-width="1.4" stroke-dasharray="3 2.4"/><text y="4.5" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="700" font-size="12" fill="#a89cb0">?</text></g>`;
}
function trailPath() {
  const P = Object.keys(STOPS).map(k => STOPS[k].s);
  let d = `M${P[0][0]} ${MH + 6} L${P[0][0]} ${P[0][1]}`;
  for (let i = 1; i < P.length; i++) {
    const [x1, y1] = P[i - 1], [x2, y2] = P[i], dy = (y1 - y2) * 0.55;
    d += ` C${x1} ${y1 - dy} ${x2} ${y2 + dy} ${x2} ${y2}`;
  }
  return d;
}
const TRAIL = trailPath();
const PAW = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(.42)" fill="#b0603a" opacity=".7"><ellipse cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g>`;

// La pergamena: ogni pezzo è ritagliato dallo stesso disegno; i pezzi chiusi sono strappi di nebbia.
// kinds = { [n]: 'done' | 'ready' | 'now' | 'sketch' | 'fog' }
function pieceArt(n, ui, labels = true) {
  const ch = chapterOf(n);
  const [vx, vy] = STOPS[n].v;
  const lab = labels && ch ? titleOf(ui, ch) : '';
  const lw = Math.min(150, lab.length * 5.2 + 16);
  return `<rect x="-10" y="-10" width="${MW + 20}" height="${MH + 20}" fill="url(#srPaper)"/>${DECO}${COMPASS}
    <path d="${TRAIL}" stroke="#ecd29c" stroke-width="11" fill="none" stroke-linecap="round"/><path d="${TRAIL}" stroke="#b0603a" stroke-width="2.6" fill="none" stroke-dasharray="1 7" stroke-linecap="round"/>
    <g transform="translate(${vx} ${vy - 3}) scale(.8)">${VIG[n] || ''}</g>
    ${lab ? `<g transform="translate(${vx} ${vy + 25})"><rect x="${-lw / 2}" y="-8" width="${lw}" height="16" rx="8" fill="#fffaf0" ${K}/><text y="3.6" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="600" font-size="9.5" fill="${INK}">${ui.esc(lab)}</text></g>` : ''}`;
}
function fogArt(n) {
  const [x, y] = STOPS[n].s, [vx, vy] = STOPS[n].v;
  const puff = (cx, cy, s, o) => `<g transform="translate(${cx} ${cy}) scale(${s})" opacity="${o}"><ellipse rx="30" ry="11" fill="#fff"/><circle cx="-12" cy="-6" r="11" fill="#fff"/><circle cx="7" cy="-9" r="14" fill="#fff"/><circle cx="20" cy="-2" r="9" fill="#fff"/></g>`;
  return `<rect x="-10" y="-10" width="${MW + 20}" height="${MH + 20}" fill="url(#srFog)"/>
    <g class="sr-mist">${puff(vx, vy + 6, 1.3, 0.55)}${puff(x + (x < 180 ? 90 : -90), y - 6, 0.9, 0.4)}${puff(x, y + 10, 0.8, 0.5)}</g>
    <g transform="translate(${vx} ${vy - 2}) scale(.8)" opacity=".1">${VIG[n] || ''}</g>
    <text x="${vx}" y="${vy + 28}" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="600" font-size="10.5" fill="#8a7c96">Capitolo ${n}</text>`;
}
const PAPER_DEFS = `<linearGradient id="srPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbefd2"/><stop offset=".5" stop-color="#f6e4bb"/><stop offset="1" stop-color="#f1dcae"/></linearGradient>
  <radialGradient id="srEdge" cx=".5" cy=".5" r=".72"><stop offset=".62" stop-color="#b8894a" stop-opacity="0"/><stop offset="1" stop-color="#b8894a" stop-opacity=".42"/></radialGradient>
  <linearGradient id="srFog" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e4dde8"/><stop offset="1" stop-color="#cdc4d6"/></linearGradient>
  <filter id="srSketch" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values=".42 .42 .1 0 .1  .38 .38 .1 0 .08  .3 .3 .1 0 .04  0 0 0 .85 0"/></filter>`;
const OUTER = (() => {
  // il bordo della pergamena, un po' frastagliato
  let d = 'M8 4';
  for (let i = 1; i <= 12; i++) d += ` L${(8 + i * (MW - 16) / 12).toFixed(1)} ${i % 2 ? 2 : 6}`;
  for (let i = 1; i <= 16; i++) d += ` L${i % 2 ? MW - 2 : MW - 6} ${(4 + i * (MH - 8) / 16).toFixed(1)}`;
  for (let i = 1; i <= 12; i++) d += ` L${(MW - 8 - i * (MW - 16) / 12).toFixed(1)} ${i % 2 ? MH - 2 : MH - 6}`;
  for (let i = 1; i <= 16; i++) d += ` L${i % 2 ? 2 : 6} ${(MH - 4 - i * (MH - 8) / 16).toFixed(1)}`;
  return d + 'Z';
})();

function kindsOf(ui) {
  const out = {};
  const cur = currentN(ui);
  for (const ch of chapters()) {
    const x = stateOf(ui, ch.n);
    out[ch.n] = x.locked ? 'fog' : x.claimed || (x.complete && st.flying !== ch.n) ? (x.claimed ? 'done' : 'ready') : 'sketch';
    if (st.flying === ch.n) out[ch.n] = 'sketch';
    if (out[ch.n] === 'sketch' && ch.n === cur) out[ch.n] = 'now';
  }
  return out;
}
function petMini(ui, x, y) {
  const p = ui.s && ui.s.pet;
  if (!p) return '';
  let m = '';
  try { m = ui.A.petMarkup(p.species, 'happy', { form: p.form || null, age: ui.petAge, plain: true }); } catch (err) { console.error(err); return ''; }
  return `<g transform="translate(${x - 19} ${y - 44})"><g class="sr-bob"><g transform="scale(.32)">${m}</g></g></g>`;
}
function mapSVG(ui) {
  const kinds = kindsOf(ui), cur = currentN(ui);
  const ns = chapters().map(c => c.n).filter(n => STOPS[n]);
  let clips = '', pieces = '', fogs = '', marks = '', hits = '', paws = '';
  for (const n of ns) {
    clips += `<clipPath id="srC${n}"><path d="${piecePath(n)}"/></clipPath>`;
    const k = kinds[n];
    if (k === 'fog') fogs += `<g clip-path="url(#srC${n})">${fogArt(n)}</g><path d="${edgeLine(n - 1)}" stroke="#fffaf0" stroke-width="3" fill="none"/><path d="${edgeLine(n)}" stroke="#fffaf0" stroke-width="3" fill="none"/>`;
    else pieces += `<g clip-path="url(#srC${n})"${k === 'sketch' || k === 'now' ? ' filter="url(#srSketch)"' : ''}>${pieceArt(n, ui)}</g>`;
    marks += marker(n, k === 'fog' ? 'fog' : k === 'done' ? 'done' : k === 'ready' ? 'ready' : 'now');
    const [sx, sy] = STOPS[n].s, [vx, vy] = STOPS[n].v;
    const ch = chapterOf(n);
    hits += `<g data-sr-open="${n}" role="button" tabindex="0" aria-label="Capitolo ${n}${k === 'fog' ? ', chiuso' : `: ${ui.esc(titleOf(ui, ch))}`}"><rect x="${Math.min(sx, vx) - 46}" y="${Math.min(sy, vy) - 38}" width="${Math.abs(sx - vx) + 92}" height="${Math.abs(sy - vy) + 84}" fill="transparent"/></g>`;
    if (n > 1 && (kinds[n] === 'done' || kinds[n] === 'ready') && (kinds[n - 1] === 'done' || kinds[n - 1] === 'ready')) {
      const [x1, y1] = STOPS[n - 1].s, [x2, y2] = STOPS[n].s;
      paws += PAW(Math.round(x1 * 0.6 + x2 * 0.4), Math.round(y1 * 0.6 + y2 * 0.4), x2 > x1 ? 60 : -60) + PAW(Math.round(x1 * 0.35 + x2 * 0.65), Math.round(y1 * 0.35 + y2 * 0.65) - 4, x2 > x1 ? 50 : -50);
    }
  }
  const [px, py] = STOPS[cur] ? STOPS[cur].s : STOPS[1].s;
  return `<svg class="sr-map" viewBox="0 0 ${MW} ${MH}" role="group" aria-label="La mappa del Paese di Nido">
    <defs>${PAPER_DEFS}${clips}<clipPath id="srOut"><path d="${OUTER}"/></clipPath></defs>
    <path d="${OUTER}" fill="#d9bf8a" transform="translate(3 5)" opacity=".45"/>
    <g clip-path="url(#srOut)">${pieces}${fogs}<rect width="${MW}" height="${MH}" fill="url(#srEdge)" pointer-events="none"/></g>
    <path d="${OUTER}" fill="none" stroke="#b8894a" stroke-width="1.6" opacity=".7"/>
    ${paws}${marks}${petMini(ui, px + (px < 180 ? -26 : 26), py + 6)}${hits}</svg>`;
}
// un pezzo solo, a colori, per la festa (stesso viewBox della mappa)
function pieceSVG(ui, n) {
  return `<svg viewBox="0 0 ${MW} ${MH}" aria-hidden="true"><defs>${PAPER_DEFS.replace(/id="sr/g, 'id="srF').replace(/url\(#sr/g, 'url(#srF')}<clipPath id="srFC"><path d="${piecePath(n)}"/></clipPath></defs>
    <path d="${piecePath(n)}" fill="#b8894a" opacity=".35" transform="translate(3 6)"/>
    <g clip-path="url(#srFC)">${pieceArt(n, ui).replace(/url\(#srPaper\)/g, 'url(#srFPaper)')}</g><path d="${piecePath(n)}" fill="none" stroke="#fffaf0" stroke-width="2.4"/></svg>`;
}

// ---------- il foglio ----------
const CSS = `
.sr-btn { position: absolute; right: 12px; top: 334px; z-index: 3; width: 44px; height: 44px; border-radius: 50%; border: 0; padding: 0;
  background: #fff; box-shadow: 0 4px 0 rgba(43,24,56,.12); display: grid; place-items: center; color: ${INK}; }
.sr-btn:active { transform: translateY(2px); box-shadow: 0 2px 0 rgba(43,24,56,.12); }
.sr-btn svg { width: 30px; height: 30px; }
.sr-btn[hidden] { display: none; }
.sr-btn .sr-dot { position: absolute; right: 1px; top: 1px; width: 13px; height: 13px; border-radius: 50%; background: #e23d78; border: 2.5px solid #fff; animation: srdot 1.6s ease-in-out infinite; }
.sr-btn .sr-dot[hidden] { display: none; }
@keyframes srdot { 50% { transform: scale(1.18); } }
.sr-top { display: flex; align-items: center; gap: 10px; margin: 0 44px 8px 0; }
.sr-top h2 { margin: 0 !important; }
.sr-sub { color: #8a5a3c; font-weight: 800; font-size: 14px; margin: -2px 0 10px !important; }
.sr-mapbox { position: relative; margin: 0 -4px; }
.sr-map { display: block; width: 100%; height: auto; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
.sr-map [data-sr-open] { cursor: pointer; }
.sr-map .sr-ring { transform-box: fill-box; transform-origin: center; animation: srring 1.8s ease-out infinite; }
@keyframes srring { from { transform: scale(.8); opacity: 1; } to { transform: scale(1.5); opacity: 0; } }
.sr-map .sr-bob { animation: srbob 2.4s ease-in-out infinite; }
@keyframes srbob { 50% { transform: translateY(-3px); } }
.sr-map .sr-mist { animation: srmist 9s ease-in-out infinite alternate; }
@keyframes srmist { to { transform: translateX(10px); } }
.sr-legend { display: flex; flex-wrap: wrap; gap: 6px 12px; font-size: 13px; font-weight: 800; color: #6b5674; margin: 8px 0 0; }
.sr-legend i { display: inline-block; width: 12px; height: 12px; border-radius: 4px; vertical-align: -1px; margin-right: 4px; }
.sr-cta { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; align-items: center; background: linear-gradient(120deg, #fff1d6, #ffe1ee); border-radius: 18px; padding: 10px 12px; margin: 0 0 12px; }
.sr-cta b { font: 600 16px/1.2 Fredoka, Nunito, sans-serif; }
.sr-cta small { display: block; color: #6b5674; font-weight: 700; font-size: 13px; }
.sr-cta .btn { min-height: 42px; padding: 0 14px; font-size: 15px; }
.sr-back { border: 0; background: #fff1d6; color: #8a5a3c; border-radius: 99px; min-height: 36px; padding: 0 14px 0 10px; font: 800 14px Nunito, sans-serif; display: inline-flex; align-items: center; gap: 4px; }
.sr-scene.cd-art { position: relative; aspect-ratio: 3 / 2; border-radius: 22px; box-shadow: 0 0 0 3px #f6e3b4, 0 6px 0 rgba(43,24,56,.1); background: #f6e3c4; margin: 0 0 12px; overflow: hidden; }
.sr-scene .sr-tag { position: absolute; left: 10px; top: 10px; z-index: 3; background: rgba(255,250,240,.92); color: #8a5a3c; border-radius: 99px; padding: 3px 10px; font: 800 12px Nunito, sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.sr-scene .sr-fog { position: absolute; inset: 0; z-index: 2; display: grid; place-items: center; text-align: center; padding: 16px;
  background: radial-gradient(ellipse at 30% 40%, rgba(255,255,255,.75), transparent 55%), radial-gradient(ellipse at 75% 65%, rgba(255,255,255,.7), transparent 50%), rgba(214,206,222,.78);
  -webkit-backdrop-filter: blur(5px); backdrop-filter: blur(5px); }
.sr-fog b { display: block; font: 600 22px/1.15 Fredoka, Nunito, sans-serif; color: ${INK}; }
.sr-fog small { display: block; margin-top: 4px; font-weight: 800; font-size: 13.5px; color: #5a4a66; max-width: 280px; }
.sr-fog svg { width: 38px; height: 38px; margin: 0 auto 4px; display: block; }
.sr-h { margin: 0 0 10px; }
.sr-h small { display: block; color: #8a5a3c; font-weight: 800; font-size: 13px; text-transform: uppercase; letter-spacing: .04em; }
.sr-h h2 { margin: 2px 0 0 !important; }
.sr-book { position: relative; background: #fffaf0; border-radius: 20px; padding: 16px 16px 12px; box-shadow: inset 0 0 0 2px #f3e2bf, 0 4px 0 rgba(43,24,56,.06); touch-action: pan-y; -webkit-user-select: none; user-select: none; overflow: hidden; }
.sr-book::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 8px; background: linear-gradient(90deg, rgba(184,137,74,.18), transparent); }
.sr-page { min-height: 7.6em; font: 600 17.5px/1.45 Nunito, sans-serif; color: ${INK}; margin: 0 !important; }
.sr-page.in-l { animation: srinl .32s ease-out; }
.sr-page.in-r { animation: srinr .32s ease-out; }
@keyframes srinl { from { transform: translateX(28px); opacity: 0; } }
@keyframes srinr { from { transform: translateX(-28px); opacity: 0; } }
.sr-nav { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }
.sr-nav button { border: 0; border-radius: 99px; min-height: 40px; min-width: 44px; padding: 0 14px; font: 800 15px Nunito, sans-serif; background: #f6e3b4; color: ${INK}; }
.sr-nav button[disabled] { opacity: .35; }
.sr-nav button.sr-go { background: ${INK}; color: #fff; }
.sr-dots { display: flex; gap: 6px; }
.sr-dots i { width: 8px; height: 8px; border-radius: 50%; background: #ead7b0; }
.sr-dots i.on { background: #b0603a; transform: scale(1.2); }
.sr-steps { list-style: none; margin: 6px 0 8px; padding: 0; display: grid; gap: 8px; }
.sr-step { display: grid; grid-template-columns: 34px 1fr; gap: 2px 10px; align-items: center; background: #fff6f8; border-radius: 16px; padding: 9px 12px 9px 9px; }
.sr-step .sr-ck { grid-row: span 2; width: 34px; height: 34px; border-radius: 50%; border: 2.5px dashed #d8c0cc; display: grid; place-items: center; background: #fff; }
.sr-step .sr-ck svg { width: 20px; height: 20px; }
.sr-step b { font: 600 16px/1.2 Fredoka, Nunito, sans-serif; }
.sr-step small { color: #6b5674; font-weight: 700; font-size: 13.5px; line-height: 1.3; }
.sr-step.sr-ok { background: color-mix(in srgb, var(--pc, #2fa36b) 12%, #fff); }
.sr-step.sr-ok .sr-ck { border: 0; background: var(--pc, #2fa36b); }
.sr-step.sr-ok small { color: color-mix(in srgb, var(--pc, #2fa36b) 70%, #2b1838); font-weight: 800; }
.sr-who { display: inline-flex; align-items: center; gap: 4px; }
.sr-who i { width: 10px; height: 10px; border-radius: 50%; background: var(--pc); display: inline-block; }
.sr-claim { width: 100%; min-height: 52px; font-size: 17px; background: linear-gradient(90deg, #e0a52a, #ff8fb0); color: ${INK}; animation: srglow 1.6s ease-in-out infinite alternate; }
@keyframes srglow { to { box-shadow: 0 0 0 6px rgba(255,194,61,.25), 0 0 22px rgba(255,194,61,.55); } }
.sr-done { display: flex; align-items: center; gap: 10px; background: #fff3c2; border-radius: 16px; padding: 10px 12px; font-weight: 800; margin: 6px 0 10px; }
.sr-done svg { width: 34px; height: 34px; flex: none; }
.sr-fly { position: fixed; z-index: 45; pointer-events: none; transform-origin: 50% 50%; filter: drop-shadow(0 10px 18px rgba(43,24,56,.35)); }
.sr-fly svg { display: block; width: 100%; height: 100%; overflow: visible; }
.sr-flash { position: fixed; z-index: 44; pointer-events: none; border-radius: 50%; background: radial-gradient(circle, rgba(255,246,190,.95), rgba(255,214,110,.5) 40%, transparent 70%); }
.sr-burst { position: fixed; z-index: 46; pointer-events: none; width: 0; height: 0; }
.sr-burst i { position: absolute; font-style: normal; font-size: 18px; color: #ffc23d; text-shadow: 0 0 8px rgba(255,211,77,.9); animation: srburst 1s ease-out forwards; }
@keyframes srburst { from { transform: translate(-50%, -50%) scale(.3); opacity: 1; } to { transform: translate(calc(-50% + var(--dx)), calc(-50% + var(--dy))) scale(1.1); opacity: 0; } }
.sr-banner { position: fixed; z-index: 46; left: 50%; top: calc(18px + env(safe-area-inset-top)); transform: translateX(-50%); pointer-events: none; background: #fffaf0; color: ${INK};
  border-radius: 99px; padding: 8px 18px; font: 600 17px/1.2 Fredoka, Nunito, sans-serif; box-shadow: 0 6px 18px rgba(43,24,56,.25); white-space: nowrap; animation: srban 2.6s ease-out forwards; }
@keyframes srban { 0% { transform: translate(-50%, -20px); opacity: 0; } 12%, 80% { transform: translate(-50%, 0); opacity: 1; } 100% { transform: translate(-50%, -10px); opacity: 0; } }
.sr-pop { position: absolute; left: 12px; right: 12px; top: 64px; z-index: 5; background: #fffaf0; border-radius: 20px; padding: 10px 12px; display: flex; align-items: center; gap: 10px;
  box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 2px solid #f3e2bf; animation: srpop .35s ease-out; }
@keyframes srpop { from { transform: translateY(-14px); opacity: 0; } }
.sr-pop > svg { width: 36px; height: 36px; flex: none; }
.sr-pop span { flex: 1; font-size: 15px; line-height: 1.3; font-weight: 700; }
.sr-pop .btn { min-height: 40px; padding: 0 14px; font-size: 15px; flex: none; }
.sr-pop .sr-px { border: 0; background: #f6e3b4; width: 34px; height: 34px; border-radius: 50%; font-size: 18px; color: #6b5674; flex: none; padding: 0; }
.sr-list { display: grid; gap: 6px; margin: 6px 0; }
.sr-list div { display: flex; justify-content: space-between; gap: 8px; font-weight: 700; font-size: 14.5px; }
.sr-list em { font-style: normal; color: #8a5a3c; font-weight: 800; white-space: nowrap; }
@media (prefers-reduced-motion: reduce) { .sr-map .sr-ring, .sr-map .sr-bob, .sr-map .sr-mist, .sr-claim, .sr-page { animation: none !important; } }
`;
const LOCK = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="10" y="18" width="20" height="16" rx="4" fill="#fffaf0" stroke="${INK}" stroke-width="2"/><path d="M14 18 v-4 a6 6 0 0 1 12 0 v4" fill="none" stroke="${INK}" stroke-width="2.4"/><circle cx="20" cy="26" r="2.4" fill="${INK}"/></svg>`;
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5 l4 4 L16 6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const DOTS = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="5" cy="10" r="1.8" fill="#d8c0cc"/><circle cx="10" cy="10" r="1.8" fill="#d8c0cc"/><circle cx="15" cy="10" r="1.8" fill="#d8c0cc"/></svg>';

const $ = (id) => document.getElementById(id);
const sheetKind = () => { const el = $('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
const storyOpen = () => sheetKind() === 'story';
const petOpt = (ui) => (ui.s && ui.s.pet ? { species: ui.s.pet.species, form: ui.s.pet.form || null, age: ui.petAge } : null);
const SCENE_BOX = { W: 360, H: 240, G: 186 };

function mapHTML(ui) {
  const esc = ui.esc;
  const all = chapters(), done = all.filter(c => stateOf(ui, c.n).claimed || stateOf(ui, c.n).complete).length;
  const cur = currentN(ui), x = stateOf(ui, cur), ch = chapterOf(cur);
  const ready = claimable(ui);
  let cta = '';
  if (ready) {
    cta = `<div class="sr-cta"><div><b>Capitolo ${ready} finito!</b><small>Il pezzo di mappa e la carta vi aspettano.</small></div><button type="button" class="btn" data-sr-open="${ready}">Apri</button></div>`;
  } else if (ch && !x.locked && !x.complete) {
    const left = (x.steps || []).filter(p => !p.done).length;
    cta = `<div class="sr-cta"><div><b>${esc(titleOf(ui, ch))}</b><small>${left ? `${left === 1 ? 'Manca un passo' : `Mancano ${left} passi`} per finire il capitolo.` : 'Leggete la storia insieme.'}</small></div><button type="button" class="btn" data-sr-open="${cur}">Leggi</button></div>`;
  } else if (ch && (x.locked || x.claimed)) {
    const nx = x.locked ? cur : cur + 1, y = x.locked ? x : stateOf(ui, nx);
    if (chapterOf(nx)) {
      const L = lockText(ui, nx, y);
      cta = `<div class="sr-cta"><div><b>Capitolo ${nx}: ${esc(L.big.charAt(0).toLowerCase() + L.big.slice(1))}</b><small>${esc(L.small)}</small></div><button type="button" class="btn alt" data-sr-open="${nx}">Sbircia</button></div>`;
    } else {
      cta = '<div class="sr-cta"><div><b>La mappa è tutta intera</b><small>Il tesoro l\'avete trovato: eravate voi.</small></div></div>';
    }
  }
  return `<div class="sr-top"><h2>La mappa del Paese di Nido</h2></div>
    <p class="sr-sub">${done}/${all.length || TOTAL()} pezzi ritrovati${done >= (all.length || 8) ? ' · la mappa è completa!' : ''}</p>${cta}
    <div class="sr-mapbox">${mapSVG(ui)}</div>
    <div class="sr-legend"><span><i style="background:#ffc23d"></i>finito</span><span><i style="background:#d9c7a8"></i>in corso</span><span><i style="background:#d6cede"></i>ancora nella nebbia</span></div>
    <p class="muted" style="margin-top:10px">Ogni settimana si apre un capitolo nuovo. Lo vivete in due, giocando come sempre: se saltate una settimana, vi aspetta.</p>`;
}

function stepsHTML(ui, x) {
  const esc = ui.esc;
  const list = (x.steps || []).map(p => {
    const label = textOf(ui, p.label), hint = textOf(ui, p.hint);
    if (p.done) {
      const pids = [p.by, ...(Array.isArray(p.with) ? p.with : [])].filter((id, i, a) => id && a.indexOf(id) === i && ui.s.players[id]);
      const nm = pids.map(id => ui.player(id).name);
      const who = !nm.length ? 'Fatto' : nm.length === 1 ? `Fatto da ${nm[0]}` : p.together ? `Insieme: ${nm.join(' e ')}` : `Fatto da ${nm.join(' e ')}`;
      const col = pids.length ? ui.player(pids[0]).color : '#2fa36b';
      const dots = pids.map(id => `<i style="--pc:${esc(ui.player(id).color)}"></i>`).join('');
      return `<li class="sr-step sr-ok" style="--pc:${esc(col)}"><span class="sr-ck">${CHECK}</span><b>${esc(label)}</b><small class="sr-who">${dots}${esc(who)}</small></li>`;
    }
    // p.alt: la funzione di questo passo si apre più avanti (livelli del nido): per ora vale l'alternativa
    const extra = p.alt ? ' Per ora va bene così: il resto si apre con i livelli del nido.' : '';
    return `<li class="sr-step"><span class="sr-ck">${DOTS}</span><b>${esc(label)}</b><small>${esc((hint || 'Giocando come sempre, prima o poi succede.') + extra)}</small></li>`;
  }).join('');
  const two = Object.keys((ui.s && ui.s.players) || {}).length >= 2;
  const miss = (x.missing || []).filter(id => ui.s.players[id]);
  const left = (x.steps || []).filter(p => !p.done).length;
  const note = !two ? '' : miss.length === 1 && !left ? `Manca solo un passo di ${ui.player(miss[0]).name}: anche rifare un passo già fatto vale.`
    : miss.length === 1 ? `Serve almeno un passo anche di ${ui.player(miss[0]).name}.` : 'Servite tutti e due: ognuno almeno un passo.';
  return `<h3>I tre passi</h3><ul class="sr-steps">${list}</ul>${note && !x.complete ? `<p class="muted">${esc(note)}</p>` : ''}`;
}

function bookHTML(ui, pages, i, dir) {
  const esc = ui.esc, last = i >= pages.length - 1;
  return `<p class="sr-page${dir ? ` in-${dir}` : ''}" aria-live="polite">${esc(pages[i] || '')}</p>
    <div class="sr-nav"><button type="button" data-sr-page="prev" aria-label="Pagina prima" ${i <= 0 ? 'disabled' : ''}>‹</button>
      <span class="sr-dots" aria-label="Pagina ${i + 1} di ${pages.length}">${pages.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
      <button type="button" data-sr-page="next" class="${last ? 'sr-go' : ''}">${last ? 'I passi ↓' : 'Avanti ›'}</button></div>`;
}

function chapterHTML(ui, n) {
  const esc = ui.esc, ch = chapterOf(n), x = stateOf(ui, n);
  if (!ch) return mapHTML(ui);
  const place = placeOf(ui, ch);
  let scene = '';
  try { scene = CD.storySceneHTML(n, { A: ui.A, pet: x.locked ? null : petOpt(ui), box: SCENE_BOX, suffix: '-sr' }); } catch (err) { console.error(err); }
  let fog = '';
  if (x.locked) { const L = lockText(ui, n, x); fog = `<div class="sr-fog"><div>${LOCK}<b>${esc(L.big)}</b><small>${esc(L.small)}</small></div></div>`; }
  let html = `<div class="sr-top"><button type="button" class="sr-back" data-sr-map>‹ La mappa</button></div>
    <div class="sr-scene cd-art">${scene}<span class="sr-tag">Capitolo ${n}</span>${fog}</div>
    <div class="sr-h"><small>${esc(place || `Capitolo ${n} di ${TOTAL()}`)}</small><h2>${esc(x.locked ? `Capitolo ${n}` : titleOf(ui, ch))}</h2></div>`;
  if (x.locked) return html + `<p class="muted">Il pezzo di mappa è ancora avvolto nella nebbia. Intanto, ${esc(names(ui).pet)} ha tanta voglia di giocare con voi.</p>`;
  const pages = pagesOf(ui, ch);
  if (st.page >= pages.length) st.page = Math.max(0, pages.length - 1);
  if (pages.length) html += `<div class="sr-book" id="srBook">${bookHTML(ui, pages, st.page, '')}</div>`;
  html += stepsHTML(ui, x);
  if (x.complete && !x.claimed) html += `<button type="button" class="btn sr-claim" data-sr-claim="${n}" ${st.busy ? 'disabled' : ''}>Ritira il pezzo di mappa</button>`;
  else if (x.claimed) html += `<div class="sr-done">${TILE_ICON}<span>Capitolo finito: il pezzo è sulla mappa.</span></div><div class="row"><button type="button" class="btn alt" data-sr-card="${n}">Guarda la carta del capitolo</button></div>`;
  return html;
}

function render(ui) { return st.view === 'chapter' ? chapterHTML(ui, st.n) : mapHTML(ui); }
function openStory(ui, n = 0) {
  if (ui.s && ui.lockGate && ui.lockGate('storia')) return; // livelli (js/ui/levels.js): la storia si apre al livello 4 del nido
  if (!ui.s || !started(ui)) {
    ui.openSheet(`<h2>La mappa del Paese di Nido</h2><p>${petOk(ui.s) ? 'La mappa si sta ancora disegnando: tra poco la trovate qui.' : 'Quando il cucciolo sarà nato, troverà qualcosa sotto il cuscino…'}</p>`, 'story');
    return;
  }
  if (n && !pendingCelebration(ui)) { openChapter(ui, n); return; } // c'è una festa da vedere: prima la mappa
  st.view = 'map';
  if (storyOpen()) { $('sheetBody').innerHTML = render(ui); const P = document.querySelector('#sheet .panel'); if (P) P.scrollTop = 0; } else ui.openSheet(render(ui), 'story');
  st.key = stateKey(ui);
  afterRender(ui);
  maybeCelebrate(ui);
}
function maybeCelebrate(ui) {
  const c = pendingCelebration(ui);
  if (c && !st.flying) setTimeout(() => { if (storyOpen() && st.view === 'map' && !st.flying && pendingCelebration(ui) === c) celebrate(ui, c); }, 450);
}
function openChapter(ui, n) {
  if (!chapterOf(n)) return;
  if (st.view !== 'chapter' || st.n !== n) st.page = local(ui).page[n] || 0;
  st.view = 'chapter'; st.n = n;
  if (storyOpen()) $('sheetBody').innerHTML = render(ui); // già aperto: niente animazione del foglio
  else ui.openSheet(render(ui), 'story');
  st.key = stateKey(ui);
  const P = document.querySelector('#sheet .panel');
  if (P) P.scrollTop = 0;
  afterRender(ui);
  const x = stateOf(ui, n);
  // letto (spegne il pallino). Se c'è una festa ancora da vedere, aspetto: story.read la segnerebbe come vista.
  if (!x.locked && !pendingCelebration(ui) && unseenItems(ui).some(u => u.n === n && u.kind === 'nuovo')) ui.act('story.read', { n }, true);
}
function rerender(ui) {
  if (!storyOpen()) return;
  const B = $('sheetBody'), P = B && B.closest('.panel'), top = P ? P.scrollTop : 0;
  B.innerHTML = render(ui);
  if (P) P.scrollTop = top;
  st.key = stateKey(ui);
  afterRender(ui);
}
function afterRender(ui) {
  const book = $('srBook');
  if (book) bindSwipe(ui, book);
}

// ---------- sfogliare ----------
function turn(ui, d) {
  const ch = chapterOf(st.n), pages = pagesOf(ui, ch), book = $('srBook');
  if (!book || !pages.length) return;
  const i = st.page + d;
  if (i < 0) return;
  if (i >= pages.length) { // dopo l'ultima pagina: i passi
    const h = book.parentElement.querySelector('.sr-steps');
    if (h) h.previousElementSibling.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  st.page = i;
  const L = local(ui);
  L.page[st.n] = i; saveLocal(ui);
  book.innerHTML = bookHTML(ui, pages, i, d > 0 ? 'l' : 'r');
  try { ui.sfx.tap(); } catch { /* */ }
}
function bindSwipe(ui, book) {
  book.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return;
    st.swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  const up = (e) => {
    const p = st.swipe;
    if (!p || p.id !== e.pointerId) return;
    st.swipe = null;
    if (e.type !== 'pointerup') return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) turn(ui, dx < 0 ? 1 : -1);
    else if (Math.hypot(dx, dy) < 10 && performance.now() - p.t < 500) { // tocco: metà destra avanti, sinistra indietro
      const r = book.getBoundingClientRect();
      turn(ui, e.clientX > r.left + r.width * 0.35 ? 1 : -1);
    }
  };
  book.addEventListener('pointerup', up);
  book.addEventListener('pointercancel', up);
}

// ---------- ritirare e festeggiare ----------
async function claim(ui, n, btn) {
  if (st.busy) return;
  st.busy = true;
  if (btn) btn.disabled = true;
  const r = await ui.act('story.claim', { n }, true);
  st.busy = false;
  if (!r || !r.ok) {
    if (btn) btn.disabled = false;
    ui.toast(ui.esc((r && r.say) || 'Non è andata, riprova.'));
    try { ui.sfx.no(); } catch { /* */ }
    rerender(ui);
    return;
  }
  // torno alla mappa con il pezzo ancora a matita, poi lo faccio volare
  st.view = 'map';
  st.flying = n;
  rerender(ui);
  const P = document.querySelector('#sheet .panel');
  if (P) P.scrollTop = 0;
  setTimeout(() => celebrate(ui, n, r), 120);
}

const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
function burstAt(x, y, n = 14) {
  const b = document.createElement('div');
  b.className = 'sr-burst';
  b.style.left = `${x}px`; b.style.top = `${y}px`;
  b.innerHTML = Array.from({ length: n }, (_, i) => {
    const a = i / n * Math.PI * 2, rr = 50 + (i % 3) * 22;
    return `<i style="--dx:${(Math.cos(a) * rr).toFixed(0)}px;--dy:${(Math.sin(a) * rr).toFixed(0)}px;animation-delay:${(i % 4) * 0.04}s">${i % 3 ? '✦' : '♥'}</i>`;
  }).join('');
  document.body.appendChild(b);
  setTimeout(() => b.remove(), 1300);
}
function celebrate(ui, n, r = null) {
  const L = local(ui);
  L.cel[n] = 1; saveLocal(ui);
  if (!r) ui.act('story.read', { n }, true); // la festa vista (anche quella dell'altro)
  if (st.flying !== n && !reduced()) { st.flying = n; rerender(ui); } // il pezzo torna a matita, poi vola a colori
  const map = document.querySelector('#sheet .sr-map');
  const finish = () => {
    st.flying = 0;
    rerender(ui);
    const m2 = document.querySelector('#sheet .sr-map');
    if (m2 && STOPS[n]) {
      const R0 = m2.getBoundingClientRect(), k = R0.width / MW, [sx, sy] = STOPS[n].s;
      burstAt(R0.left + sx * k, R0.top + sy * k);
    }
    try { ui.sfx.love(); } catch { /* */ }
    const ban = document.createElement('div');
    ban.className = 'sr-banner';
    const coins = r && r.coins;
    ban.textContent = (n >= TOTAL() ? 'La mappa è completa!' : `Pezzo ${n} ritrovato!`) + (coins ? ` +${coins} zampette` : '');
    document.body.appendChild(ban);
    setTimeout(() => ban.remove(), 2700);
    setTimeout(() => openCard(ui, n, r, true), reduced() ? 300 : 1200);
  };
  if (!map || reduced() || !STOPS[n]) { finish(); return; }
  // il posto del pezzo deve essere in vista (sul telefono la mappa è più alta dello schermo)
  const P = map.closest('.panel');
  if (P) {
    const R1 = map.getBoundingClientRect(), k1 = R1.width / MW;
    const ty = R1.top + ((STOPS[n].s[1] + STOPS[n].v[1]) / 2) * k1;
    P.scrollTop += ty - innerHeight * 0.62;
  }
  const R0 = map.getBoundingClientRect();
  const fly = document.createElement('div');
  fly.className = 'sr-fly';
  Object.assign(fly.style, { left: `${R0.left}px`, top: `${R0.top}px`, width: `${R0.width}px`, height: `${R0.height}px` });
  fly.innerHTML = pieceSVG(ui, n);
  // parte dal centro dello schermo, grande e storto; arriva esatto al suo posto
  const k = R0.width / MW, [vx, vy] = STOPS[n].v, [sx, sy] = STOPS[n].s;
  const cx = R0.left + ((vx + sx) / 2) * k, cy = R0.top + ((vy + sy) / 2) * k;
  const dx = innerWidth / 2 - cx, dy = innerHeight * 0.42 - cy;
  fly.style.transformOrigin = `${cx - R0.left}px ${cy - R0.top}px`;
  const flash = document.createElement('div');
  flash.className = 'sr-flash';
  const fs = Math.min(innerWidth, 420);
  Object.assign(flash.style, { left: `${innerWidth / 2 - fs / 2}px`, top: `${innerHeight * 0.42 - fs / 2}px`, width: `${fs}px`, height: `${fs}px` });
  document.body.appendChild(flash);
  document.body.appendChild(fly);
  try { ui.sfx.hatch(); } catch { /* */ }
  try { ui.hearts && ui.hearts(3); } catch { /* */ }
  const start = `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) scale(1.7) rotate(-14deg)`;
  let done = false;
  const end = () => { if (done) return; done = true; fly.remove(); flash.remove(); finish(); };
  try {
    flash.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 1700, easing: 'ease-out' });
    const a = fly.animate([
      { transform: `${start} translateY(30px)`, opacity: 0 },
      { transform: start, opacity: 1, offset: 0.18 },
      { transform: `translate(${(dx * 0.92).toFixed(0)}px, ${(dy * 0.92).toFixed(0)}px) scale(1.62) rotate(-8deg)`, opacity: 1, offset: 0.42 },
      { transform: 'translate(0, -6px) scale(1.04) rotate(1.5deg)', opacity: 1, offset: 0.86 },
      { transform: 'none', opacity: 1 },
    ], { duration: 1900, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
    a.onfinish = end;
    setTimeout(end, 2600);
  } catch (err) { console.error(err); end(); }
}
function openCard(ui, n, r = null, fresh = false) {
  const id = (r && typeof r.card === 'string' && r.card) || `storia:${n}`;
  try { CD.openCatalogCard(ui, id, { pet: petOpt(ui), fresh, bar: false }); } catch (err) { console.error(err); }
}

// ---------- l'avviso nella stanza ----------
function hidePop() { clearTimeout(st.popTimer); if (st.pop) { st.pop.remove(); st.pop = null; } }
function freeForPop(ui) {
  const v = ui.view;
  if (performance.now() - st.bootAt < 10000) return false;
  const away = $('away');
  if (away && !away.hidden) return false;
  if (document.hidden || !v || v.capture || v.busy || (v.mode && v.mode !== 'idle')) return false;
  if (document.querySelector('.cd-ov, .cl-ov, .cl-pop, .cal-note, .lf-card, .gd-card, .sr-fly, .lv-party')) return false;
  if (ui.lockOf && ui.lockOf('storia')) return false; // livelli: niente avvisi della storia finché è chiusa
  if (ui.partyPending && ui.partyPending()) return false; // e prima viene la festa dello sblocco
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // e prima il mini tutorial (js/ui/tutorial.js)
  const sh = $('sheet');
  return !(sh && !sh.hidden);
}
function popFor(ui) {
  const L = local(ui);
  const cel = pendingCelebration(ui);
  if (cel && !L.pop[`c${cel}`]) {
    const by = stateOf(ui, cel).claimedBy;
    const who = by && by !== ui.me.pid && ui.s.players[by] ? ui.s.players[by].name : '';
    return { key: `c${cel}`, n: 0, text: who ? `<b>${ui.esc(who)}</b> ha ritirato un pezzo della mappa: venite a vederlo volare al suo posto!` : 'Un pezzo della mappa è tornato al suo posto: venite a vederlo!' };
  }
  const ready = claimable(ui);
  if (ready && !L.pop[`r${ready}`]) return { key: `r${ready}`, n: ready, text: `Capitolo ${ready} finito! Il pezzo di mappa vi aspetta.` };
  const u = unseenList(ui, 'nuovo').slice(-1)[0];
  if (u && !L.pop[`u${u}`] && chapterOf(u) && !stateOf(ui, u).complete) return { key: `u${u}`, n: u, text: `Un capitolo nuovo: <b>${ui.esc(titleOf(ui, chapterOf(u)))}</b>` };
  return null;
}
function showPop(ui, p) {
  const stage = $('stage');
  if (!stage) return;
  hidePop();
  const L = local(ui);
  L.pop[p.key] = 1;
  const keys = Object.keys(L.pop);
  if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete L.pop[k];
  saveLocal(ui);
  const el = document.createElement('div');
  el.className = 'sr-pop';
  el.setAttribute('role', 'status');
  el.innerHTML = `${ICON}<span>${p.text}</span><button type="button" class="btn" data-sr-pop="go">La mappa</button><button type="button" class="sr-px" data-sr-pop="x" aria-label="Chiudi">×</button>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sr-pop]');
    if (!b) return;
    try { ui.sfx.tap(); } catch { /* */ }
    hidePop();
    if (b.dataset.srPop === 'go') openStory(ui, p.n);
  });
  stage.appendChild(el);
  st.pop = el;
  st.popTimer = setTimeout(hidePop, 14000);
  try { ui.sfx.ding(); } catch { /* */ }
}

// ---------- il pulsante nella stanza ----------
const COLUMN = ['.ph-cam', '.wd-btn', '.duo-btn', '.ev-btn', '.cl-btn'];
function placeButton(ui) {
  const b = st.btn, s = ui.s;
  const show = !!(started(ui) && !s.pet.away && !ui.view.capture);
  if (show !== st.shown) { st.shown = show; b.hidden = !show; }
  if (!show) return;
  let top = 64;
  const stage = b.parentElement;
  for (const sel of COLUMN) {
    const el = stage.querySelector(`:scope > ${sel}`);
    if (el && !el.hidden && el.offsetParent !== null) top = Math.max(top, el.offsetTop + 54);
  }
  if (top !== st.top) { st.top = top; b.style.top = `${top}px`; }
  const dot = b.querySelector('.sr-dot');
  const on = needsDot(ui);
  if (dot.hidden === on) dot.hidden = !on;
  b.setAttribute('aria-label', on ? 'La mappa: c\'è qualcosa di nuovo' : 'La mappa della storia');
}
// cambia quando cambia qualcosa della storia (per ridisegnare il foglio aperto)
function stateKey(ui) {
  const s = ui.s;
  if (!s) return '';
  try { return JSON.stringify(s.story || null).length + ':' + JSON.stringify(s.story || null).slice(-160) + ':' + ui.S.dateKey(ui.now(), s.tz); } catch { return ''; }
}

export default {
  id: 'story',
  games: [],
  install(ui) {
    st.ui = ui;
    st.bootAt = performance.now();
    const style = document.createElement('style');
    style.id = 'story-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openStory = (n) => openStory(ui, n || 0);
    const stage = $('stage');
    if (stage) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sr-btn';
      btn.id = 'storyBtn';
      btn.hidden = true;
      btn.setAttribute('aria-label', 'La mappa della storia');
      btn.innerHTML = `${ICON}<i class="sr-dot" hidden></i>`;
      btn.addEventListener('click', () => { try { ui.sfx.tap(); } catch { /* */ } hidePop(); openStory(ui); });
      stage.appendChild(btn);
      st.btn = btn;
    }
    document.addEventListener('click', (e) => {
      if (!e.target.closest) return;
      const any = e.target.closest('[data-sr-go]');
      if (any) { try { ui.sfx.tap(); } catch { /* */ } openStory(ui); return; }
      if (!storyOpen() || !e.target.closest('#sheetBody')) return;
      const o = e.target.closest('[data-sr-open]');
      if (o) { try { ui.sfx.tap(); } catch { /* */ } openChapter(ui, +o.dataset.srOpen); return; }
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.srMap !== undefined) { try { ui.sfx.tap(); } catch { /* */ } st.view = 'map'; rerender(ui); const P = document.querySelector('#sheet .panel'); if (P) P.scrollTop = 0; maybeCelebrate(ui); return; }
      if (b.dataset.srPage) { turn(ui, b.dataset.srPage === 'next' ? 1 : -1); return; }
      if (b.dataset.srClaim) { claim(ui, +b.dataset.srClaim, b); return; }
      if (b.dataset.srCard) { try { ui.sfx.tap(); } catch { /* */ } openCard(ui, +b.dataset.srCard); }
    });
    document.addEventListener('keydown', (e) => {
      if (!storyOpen() || st.view !== 'chapter' || document.querySelector('.cd-ov')) return;
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') turn(ui, 1);
      else if (e.key === 'ArrowLeft') turn(ui, -1);
      else if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-sr-open]')) { e.preventDefault(); openChapter(ui, +e.target.closest('[data-sr-open]').dataset.srOpen); }
    });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok || ev.type === 'story.read') return;
    st.last = 0;
    if (!mine && ev.type === 'story.claim') {
      const n = (ev.args && ev.args.n) || r.n;
      ui.toastBy(ev.by, `ha ritirato il pezzo di mappa del capitolo ${n || ''}!`);
    }
    if (!mine && !st.flying) rerender(ui);
  },
  drawItems() { return ''; },
  frame(ui) {
    const t = performance.now();
    if (t - st.last < 700) return;
    st.last = t;
    if (!ui.s || !ui.me) return;
    try {
      if (st.btn) placeButton(ui);
      if (!started(ui)) return;
      if (storyOpen()) {
        if (!st.flying && !st.busy && stateKey(ui) !== st.key && !document.querySelector('.cd-ov')) rerender(ui);
      } else if (st.pop || freeForPop(ui)) {
        if (!st.pop && t - (st.popAt || -1e9) > 10 * 60000) { const p = popFor(ui); if (p) { st.popAt = t; showPop(ui, p); } }
      }
    } catch (err) { console.error(err); }
  },
  diaryTiles(ui) {
    if (!ui.s || !ui.s.pet || !chapters().length) return [];
    const all = chapters(), done = all.filter(c => stateOf(ui, c.n).claimed).length;
    return [{ id: 'storia', label: 'La storia', count: `${done}/${all.length} capitoli`, icon: TILE_ICON, section: 'story', open: 'storia', openLabel: 'Apri la mappa',
      empty: 'La mappa è ancora strappata: il primo capitolo vi aspetta.' }];
  },
  diary(ui) {
    if (!ui.s || !chapters().length) return '';
    const esc = ui.esc;
    const rows = chapters().map(ch => {
      const x = stateOf(ui, ch.n);
      const tag = x.claimed ? 'finito ★' : x.complete ? 'premio da ritirare' : x.locked ? lockText(ui, ch.n, x).big.replace(/^Si apre/, 'si apre').replace(/^Prima finite/, 'prima finite') : `${(x.steps || []).filter(p => p.done).length}/${(x.steps || []).length || 3} passi`;
      return `<div><span>${ch.n}. ${esc(x.locked ? '???' : titleOf(ui, ch))}</span><em>${esc(tag)}</em></div>`;
    }).join('');
    return `<div class="sr-list">${rows}</div>`;
  },
};
