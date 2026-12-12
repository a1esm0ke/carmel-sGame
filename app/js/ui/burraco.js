// Modulo "burraco": l'interfaccia (tappa 30). Regole e cucciolo che gioca in js/features/burraco.js, carte in js/ui/deck.js.
// - Menu Gioca → Burraco: il foglio con "In tre" (invito all'altro telefono) e "Tu contro lui", i record e le regole.
// - Il tavolo a tutto schermo: in alto gli altri (lui con il suo disegno e i suoi fumetti, l'altra persona), le carte che
//   hanno in mano e il pozzetto; al centro le combinazioni di ciascuno, il tallone e gli scarti; in basso la tua mano
//   (fino a ~22 carte su due righe, ordinabile per seme o per valore: tocca per scegliere) e i pulsanti.
// - Le mosse degli altri (lui le fa sul server dentro l'azione che gli passa il turno) arrivano tutte insieme: qui si
//   raccontano con calma, un passo alla volta (g.log), e un tocco sul tavolo le fa vedere subito.
// - Nella stanza: l'invito in tre e "tocca a te" (anche se lui dorme: la partita non si ferma).
// La partita resta salvata: si chiude il tavolo con × e si riprende quando si vuole, al turno giusto.
// Batteria: niente requestAnimationFrame; animazioni CSS e setTimeout; un controllo leggero ogni secondo solo col tavolo aperto.
import * as B from '../features/burraco.js';
import * as D from './deck.js';

const INK = '#2b1838';
const PET = B.PET;
const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const SORT_KEY = 'nido.burraco.sort';
const st = {
  ui: null, ov: null, box: null, open: false, key: '', timer: null, sending: false,
  sel: new Set(), fresh: new Set(), freshUntil: 0, sort: 'seme', hint: '', hintErr: false,
  logGame: 0, logSeen: 0, queue: [], playing: null, playTimer: null, caption: null,
  say: null, react: null, petKey: '', panel: null,
  pop: null, popTimer: null, popKey: null, dismissed: new Set(), lastPoll: 0, cheered: 0,
};

// ---------- testi ----------
const LINES = {
  draw: ['Pesco…', 'Vediamo cosa arriva…', 'Una carta!'],
  pile: ['Prendo tutto!', 'Questi scarti mi servono!', 'Li prendo io!'],
  meld: ['Calo!', 'Ecco qua!', 'Guardate!'],
  burraco: ['Burraco!', 'Sette carte: burraco!', 'Che burraco!'],
  pot: ['Il mio pozzetto!', 'Pozzetto!'],
  close: ['Chiudo!', 'E chiudo!'],
  yourTurn: ['Tocca a te!', 'Vai, tocca a te!'],
  petWins: ['Ho vinto io! Che bella partita.', 'Evviva, ho vinto! Un\'altra?'],
  petLoses: ['Complimenti! Siete troppo forti.', 'Bella partita! La prossima la vinco io.', 'Che mano! Complimenti.'],
  petLosesOne: ['Complimenti! Mi hai battuto.', 'Bella partita! La prossima la vinco io.'],
};
const LEVEL_DESC = [
  'è un po\' goffo e cala quasi a caso (ma si diverte tantissimo)',
  'cala tutto quello che può',
  'tiene le coppie e sta attento a non darvi carte utili',
  'è forte: ricorda gli scarti, prepara i burraco e chiude quando è avanti',
];
const levelLine = (ui, lvl) => `${petName(ui)} gioca ${B.LEVEL_LABEL[lvl]}: ${LEVEL_DESC[lvl]}.`;
const WHY = { chiusura: 'chiusura', tallone: 'Il tallone è finito: si contano i punti.', lunga: 'La mano è durata tanto: si contano i punti.', chiusa: 'La partita è stata chiusa a metà.', ferma: 'La partita era ferma da giorni: si è chiusa da sola.' };

// ---------- disegni ----------
const BACK_MINI = '<svg viewBox="0 0 12 16" aria-hidden="true"><rect x=".5" y=".5" width="11" height="15" rx="2" fill="#ff8fa8" stroke="#fff" stroke-width="1"/><circle cx="6" cy="8" r="2" fill="#fff" opacity=".8"/></svg>';
const POT = (taken) => `<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="2" y="4" width="12" height="11" rx="2" fill="${taken ? '#ffc23d' : '#ff8fa8'}" stroke="${INK}" stroke-width="1.3"/><rect x="5" y="1" width="12" height="11" rx="2" fill="${taken ? '#ffd970' : '#ffb3c5'}" stroke="${INK}" stroke-width="1.3"/>${taken ? `<path d="M8 6.5l2 2 4-4" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`;
export const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <g transform="rotate(-16 13 22)"><rect x="4" y="10" width="15" height="21" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.7"/><text x="6.5" y="18" font-family="Fredoka,sans-serif" font-weight="700" font-size="7" fill="#e2364f">7</text><path d="M11.5 26c-.6-.6-3.8-2.6-3.8-4.6 0-1.2.9-2.1 1.9-2.1.8 0 1.5.5 1.9 1.1.4-.6 1.1-1.1 1.9-1.1 1 0 1.9.9 1.9 2.1 0 2-3.2 4-3.8 4.6z" fill="#e2364f"/></g>
  <rect x="13" y="7" width="15" height="21" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.7"/><text x="15.5" y="15" font-family="Fredoka,sans-serif" font-weight="700" font-size="7" fill="#e2364f">7</text><path d="M20.5 18.5l3 3.8-3 3.8-3-3.8z" fill="#e2364f"/>
  <g transform="rotate(16 28 22)"><rect x="21" y="10" width="15" height="21" rx="3" fill="#fff7e0" stroke="${INK}" stroke-width="1.7"/><path d="M28.5 15l1.5 3.2 3.4.4-2.5 2.3.7 3.4-3.1-1.7-3.1 1.7.7-3.4-2.5-2.3 3.4-.4z" fill="#8a5cf6" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/></g></svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#f1e6ff"/>${ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;
const PAW = '<svg viewBox="-10 -10 20 20" width="15" height="15" aria-hidden="true"><g fill="currentColor"><ellipse cx="0" cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g></svg>';
const faceOf = (c) => (B.isJoker(c) ? D.joker() : D.face(B.rankOf(c), B.suitOf(c)));

// ---------- lettura dello stato ----------
const me = (ui) => (ui.me ? ui.me.pid : null);
const gameNow = (ui) => (ui.s ? B.gameOf(ui.s) : null);
const petName = (ui) => ui.esc((ui.s && ui.s.pet && ui.s.pet.name) || 'Il cucciolo');
const seatName = (ui, seat) => (seat === PET ? petName(ui) : ui.esc(ui.player(seat).name || '?'));
// Il nome senza escape, per i testi che vengono scritti con ui.esc più tardi (didascalie, titoli): niente "&amp;" doppi.
const rawName = (ui, seat) => (seat === PET ? (ui.s && ui.s.pet && ui.s.pet.name) || 'Il cucciolo' : ui.player(seat).name || '?');
const colorOf = (ui, seat) => (seat === PET ? '#8a5cf6' : ui.player(seat).color || '#8a5cf6');
const partnerOf = (ui) => (ui.partnerId ? ui.partnerId() : null);
const online = (ui, pid) => Array.isArray(ui.presence) && ui.presence.includes(pid);
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const petReadyFor = (ui) => { const s = ui.s; return !!(s && s.phase === 'pet' && s.pet && !s.pet.away); };

// Quale schermata adesso: none | invited | waiting | unanswered | play | end
function screenOf(ui) {
  const s = ui.s, g = gameNow(ui), t = ui.now(), pid = me(ui);
  if (!s || !pid || !g) return { v: 'none' };
  const inv = B.inviteFor(s, pid, t);
  if (inv) return { v: 'invited', g: inv };
  const stt = B.statusOf(g, t);
  if (g.mode === 'tre' && g.host === pid && !g.startAt) {
    if (stt === 'invito') return { v: 'waiting', g };
    if (g.why !== 'annullato') return { v: 'unanswered', g, why: g.status === 'invito' ? 'scaduto' : g.why };
    return { v: 'none' };
  }
  if (!g.order.includes(pid) || !g.startAt) return { v: 'none' };
  if (g.status === 'gioco') return { v: 'play', g };
  if (g.status === 'fine') return { v: busyReplay(g) ? 'play' : 'end', g };
  return { v: 'none' };
}
const busyReplay = (g) => !!(st.playing || st.queue.length) && st.logGame === g.id;

// ---------- la mano ----------
function sortedHand(ui, g) {
  const hand = (g.hands[me(ui)] || []).slice();
  const wild = (c) => (B.isWild(c) ? 1 : 0);
  const rk = (c) => (B.isJoker(c) ? 99 : B.rankOf(c));
  if (st.sort === 'valore') hand.sort((a, b) => wild(a) - wild(b) || rk(a) - rk(b) || B.suitOf(a) - B.suitOf(b) || a - b);
  else hand.sort((a, b) => wild(a) - wild(b) || B.suitOf(a) - B.suitOf(b) || rk(a) - rk(b) || a - b);
  return hand;
}
function handHtml(ui, g) {
  const hand = sortedHand(ui, g), n = hand.length;
  if (!n) return '<div class="bu-hand bu-empty"><span>Nessuna carta in mano</span></div>';
  const rows = n <= 12 ? 1 : n <= 24 ? 2 : 3, per = Math.ceil(n / rows);
  let html = '';
  for (let r = 0; r < rows; r++) {
    const part = hand.slice(r * per, (r + 1) * per);
    const k = part.length;
    html += `<div class="bu-row" style="--n:${k}">${part.map((c, i) => {
      const cls = ['bu-hc', st.sel.has(c) ? 'bu-sel' : '', st.fresh.has(c) && st.freshUntil > nowMs() ? 'bu-new' : '', B.isWild(c) ? 'bu-wild' : ''].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-card="${c}" style="--i:${i}" aria-label="${ui.esc(B.cardName(c, false))}${st.sel.has(c) ? ', scelta' : ''}">${faceOf(c)}</button>`;
    }).join('')}</div>`;
  }
  return `<div class="bu-hand" style="--rows:${rows}">${html}</div>`;
}

// ---------- il racconto delle mosse degli altri ----------
// Le mosse ancora da raccontare si tolgono dalla vista (combinazioni, scarti, carte in mano, pozzetto, tallone).
function displayOf(g) {
  const pend = st.logGame === g.id ? st.queue : [];
  const v = { pile: g.pile.slice(), stock: g.stock.length, hand: {}, pots: {}, hideMeld: new Set(), hideCard: new Set(), ended: g.status === 'fine' };
  for (const seat of g.order) { v.hand[seat] = g.hands[seat].length; v.pots[seat] = g.pots[seat] !== null; }
  for (let k = pend.length - 1; k >= 0; k--) {
    const e = pend[k];
    if (e.k === 'disc') { const i = v.pile.lastIndexOf(e.c); if (i >= 0) v.pile.splice(i, 1); v.hand[e.s] += 1; }
    else if (e.k === 'draw' && e.f === 'pile') { v.pile = e.c.slice(); v.hand[e.s] -= e.c.length; }
    else if (e.k === 'draw') { v.stock += 1; v.hand[e.s] -= 1; }
    else if (e.k === 'meld') { v.hideMeld.add(`${e.s}:${e.i}`); v.hand[e.s] += e.c.length; }
    else if (e.k === 'add') { for (const c of e.c) v.hideCard.add(c); v.hand[e.s] += e.c.length; }
    else if (e.k === 'pot') { v.pots[e.s] = true; v.hand[e.s] -= e.c || 0; }
    else if (e.k === 'end') v.ended = false;
  }
  return v;
}
// Nuove mosse arrivate dal server: quelle degli altri vanno in coda, le mie sono già sullo schermo.
function takeLog(ui, g) {
  if (!g) return;
  if (st.logGame !== g.id) {
    st.logGame = g.id; st.queue = []; st.playing = null;
    // una partita appena aperta: si racconta solo quello che è successo da poco (l'ultimo giro degli altri)
    const recent = (g.log || []).filter(e => ui.now() - (g.lastAt || 0) < 15e3);
    st.logSeen = recent.length ? lastMineBefore(ui, g) : (g.n || 0);
  }
  for (const e of g.log || []) {
    if (e.n <= st.logSeen) continue;
    st.logSeen = e.n;
    if (e.s === me(ui) || e.k === 'start') continue;
    st.queue.push(e);
  }
  if (!st.playing && st.queue.length) playNext(ui);
}
// Il numero dell'ultima mossa mia (si racconta quello che è venuto dopo).
function lastMineBefore(ui, g) {
  const log = g.log || [];
  for (let i = log.length - 1; i >= 0; i--) if (log[i].s === me(ui)) return log[i].n;
  return log.length ? log[0].n - 1 : 0;
}
function stepMs(e) {
  const k = reduced() ? 0.4 : 1;
  return Math.round((e.k === 'meld' || e.k === 'add' ? 950 : e.k === 'end' ? 600 : 750) * k);
}
// La didascalia di un passo raccontato (testo semplice: barHtml la scrive con ui.esc).
export function captionOf(ui, e, g) {
  const who = rawName(ui, e.s);
  if (e.k === 'draw') return e.f === 'pile' ? `${who} prende gli scarti (${e.c.length})` : `${who} pesca dal tallone`;
  if (e.k === 'meld' || e.k === 'add') {
    const m = g && g.melds[e.s] && g.melds[e.s][e.i];
    const name = m ? B.meldName(m) : 'una combinazione';
    return e.k === 'meld' ? `${who} cala ${name}` : `${who} attacca ${e.c.length === 1 ? B.cardName(e.c[0]) : `${e.c.length} carte`}`;
  }
  if (e.k === 'pot') return `${who} prende il pozzetto`;
  if (e.k === 'disc') return `${who} scarta ${B.cardName(e.c)}`;
  if (e.k === 'end') return e.why === 'chiusura' && e.s ? `${who} chiude!` : 'La mano è finita';
  return '';
}
function playNext(ui) {
  clearTimeout(st.playTimer);
  const e = st.queue.shift();
  st.playing = e || null;
  if (!e) { afterReplay(ui); return; }
  const g = gameNow(ui);
  const pet = e.s === PET;
  const cap = captionOf(ui, e, g);
  if (e.k === 'draw') { if (pet) speak(ui, pick(e.f === 'pile' ? LINES.pile : LINES.draw), 1100); }
  else if (e.k === 'meld' || e.k === 'add') {
    const m = g && g.melds[e.s] && g.melds[e.s][e.i];
    // la festa solo quando è proprio questa mossa a fare il burraco (le carte attaccate dopo non contano ancora)
    const later = new Set(st.queue.filter(x => x.s === e.s && x.i === e.i).flatMap(x => x.c || []));
    const now = m ? m.c.filter(c => !later.has(c)).length : 0;
    if (m && now >= 7 && (e.k === 'meld' || now - e.c.length < 7)) { ui.sfx.love(); if (pet) react(ui, 'love', 1400, pick(LINES.burraco)); }
    else { ui.sfx.pop(); if (pet && e.k === 'meld') speak(ui, pick(LINES.meld), 1000); }
  } else if (e.k === 'pot') { ui.sfx.happy(); if (pet) speak(ui, pick(LINES.pot), 1200); }
  else if (e.k === 'disc') { ui.sfx.tap(); }
  else if (e.k === 'end') { if (e.why === 'chiusura' && pet) speak(ui, pick(LINES.close), 1200); }
  st.caption = cap ? { text: cap, color: colorOf(ui, e.s || PET) } : null;
  st.key = ''; render(ui);
  st.playTimer = setTimeout(() => { st.playing = null; playNext(ui); }, stepMs(e));
}
function skipReplay(ui) {
  if (!st.playing && !st.queue.length) return;
  clearTimeout(st.playTimer);
  st.queue = []; st.playing = null;
  afterReplay(ui);
}
function afterReplay(ui) {
  st.caption = null;
  const g = gameNow(ui);
  st.key = ''; render(ui);
  if (g && g.status === 'gioco' && B.isMyTurn(g, me(ui)) && st.cheered !== g.mv) {
    st.cheered = g.mv;
    ui.sfx.ding();
    speak(ui, pick(LINES.yourTurn), 1500);
  }
  if (g && g.status === 'fine' && g.result && st.endTold !== g.id) endFx(ui, g);
}

// ---------- il cucciolo al tavolo ----------
function petExpr(ui) {
  const p = ui.s && ui.s.pet;
  if (!p) return 'happy';
  if (st.react && st.react.until > nowMs()) return st.react.expr;
  return p.asleep ? 'sleep' : 'happy';
}
function petSvg(ui, expr) {
  const p = ui.s && ui.s.pet;
  if (!p) return '';
  let m = '';
  try { m = ui.A.petMarkup(p.species, expr, { form: p.form, age: ui.petAge, clean: 100 }); } catch (err) { console.error(err); }
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${m}</svg>`;
}
function react(ui, expr, ms = 1500, say = '') {
  st.react = { expr, until: nowMs() + ms };
  if (say) st.say = { text: say, until: nowMs() + Math.max(ms, 1800) };
  drawPet(ui);
  setTimeout(() => { if (st.open) drawPet(ui); }, Math.max(ms, 1800) + 40);
}
function speak(ui, text, ms = 2000) { st.say = { text, until: nowMs() + ms }; drawPet(ui); setTimeout(() => { if (st.open) drawPet(ui); }, ms + 40); }
function drawPet(ui) {
  const box = st.ov && st.ov.querySelector('[data-bu-pet]');
  if (!box) return;
  const ex = petExpr(ui), say = st.say && st.say.until > nowMs() ? st.say.text : '';
  const key = `${ex}|${say}|${box.dataset.size || ''}`;
  if (key === st.petKey && box.childElementCount) return;
  st.petKey = key;
  box.classList.toggle('bu-hop', ex === 'love');
  box.innerHTML = `${petSvg(ui, ex)}${say ? `<span class="bu-say">${ui.esc(say)}</span>` : ''}`;
}

// ---------- il tavolo ----------
// I punti in tavola che si vedono adesso (durante il racconto, senza le combinazioni non ancora mostrate).
function shownPoints(g, v, seat) {
  let pts = 0;
  g.melds[seat].forEach((m, i) => {
    if (v.hideMeld.has(`${seat}:${i}`)) return;
    const cards = m.c.filter(c => !v.hideCard.has(c));
    pts += cards.reduce((a, c) => a + B.pointsOf(c), 0);
    if (cards.length >= 7) pts += m.w ? B.BONUS.dirty : B.BONUS.clean;
  });
  return pts;
}
function oppHtml(ui, g, v, seat) {
  const turn = g.status === 'gioco' && g.order[g.turn] === seat && !busyReplay(g);
  const pet = seat === PET;
  const sc = { table: shownPoints(g, v, seat) };
  const av = pet ? `<span class="bu-av bu-avpet" data-bu-pet></span>` : `<span class="bu-av" style="--c:${colorOf(ui, seat)}">${ui.esc((ui.player(seat).name || '?').slice(0, 1).toUpperCase())}</span>`;
  const n = Math.max(0, v.hand[seat]);
  return `<div class="bu-opp${turn ? ' bu-turn' : ''}${pet ? ' bu-petseat' : ''}" style="--c:${colorOf(ui, seat)}">${av}
    <div class="bu-oi"><b>${seatName(ui, seat)}${turn ? ' <em>di turno</em>' : ''}</b>
    <small><span class="bu-cnt">${BACK_MINI}${n}</span><span class="bu-pz${v.pots[seat] ? '' : ' bu-taken'}" title="${v.pots[seat] ? 'Pozzetto da prendere' : 'Pozzetto preso'}">${POT(!v.pots[seat])}</span><span class="bu-pts">${sc.table}</span></small></div></div>`;
}
function meldHtml(ui, g, v, seat, m, i, mine, targets) {
  if (v.hideMeld.has(`${seat}:${i}`)) return '';
  const cards = m.c.filter(c => !v.hideCard.has(c));
  const fresh = st.playing && st.playing.s === seat && st.playing.i === i && (st.playing.k === 'meld' || st.playing.k === 'add');
  const bur = cards.length >= 7 ? (m.w ? ' bu-dirty' : ' bu-clean') : '';
  const can = mine && targets.has(i);
  const tag = mine ? 'button' : 'div';
  const lab = cards.length >= 7 ? `<i class="bu-btag">${m.w ? 'burraco sporco' : 'burraco pulito'}</i>` : '';
  return `<${tag}${mine ? ' type="button"' : ''} class="bu-meld${bur}${can ? ' bu-can' : ''}${fresh ? ' bu-fresh' : ''}" ${mine ? `data-meld="${i}"` : ''} style="--n:${cards.length}" aria-label="${ui.esc(B.meldName(m))}">${lab}${cards.map((c, k) => `<span class="bu-mc${fresh && st.playing.c.includes(c) ? ' bu-mnew' : ''}" style="--k:${k}">${faceOf(c)}</span>`).join('')}</${tag}>`;
}
function meldsHtml(ui, g, v) {
  const pid = me(ui);
  const sel = [...st.sel];
  const targets = new Set();
  if (sel.length && B.isMyTurn(g, pid) && g.phase === 'gioca') g.melds[pid].forEach((m, i) => { if (B.checkAttach(g, pid, sel, i).meld) targets.add(i); });
  const order = [...g.order.filter(x => x !== pid), pid];
  return order.map(seat => {
    const list = g.melds[seat].map((m, i) => meldHtml(ui, g, v, seat, m, i, seat === pid, targets)).join('');
    return `<div class="bu-ms${seat === pid ? ' bu-mine' : ''}" style="--c:${colorOf(ui, seat)}"><span class="bu-ml">${seat === pid ? 'Le tue combinazioni' : `${seatName(ui, seat)}`}<em>${shownPoints(g, v, seat)} punti</em></span>
      <div class="bu-mlist">${list || `<span class="bu-none">${seat === pid ? 'Cala un tris o una scala: almeno tre carte.' : 'Ancora niente in tavola.'}</span>`}</div></div>`;
  }).join('');
}
function centerHtml(ui, g, v) {
  const pid = me(ui), mine = B.isMyTurn(g, pid) && g.phase === 'pesca' && !busyReplay(g);
  const pile = v.pile;
  const last = pile.length ? pile[pile.length - 1] : null;
  const dropping = st.playing && st.playing.k === 'disc';
  const pileCards = pile.map((c, k) => `<span class="bu-pc${k === pile.length - 1 && dropping ? ' bu-drop' : ''}" style="--k:${k}">${faceOf(c)}</span>`).join('');
  return `<div class="bu-center">
    <button type="button" class="bu-stock${mine ? ' bu-glow' : ''}" data-bu="stock" ${mine ? '' : 'tabindex="-1"'} aria-label="Tallone: ${v.stock} carte">${D.back()}<b>${v.stock}</b></button>
    <div class="bu-pw"><button type="button" class="bu-pile${mine && pile.length ? ' bu-glow' : ''}" data-bu="pile" ${mine && pile.length ? '' : 'tabindex="-1"'} aria-label="Scarti: ${pile.length} carte${last !== null ? `, in cima ${ui.esc(B.cardName(last))}` : ''}" style="--n:${pile.length}">
      ${pile.length ? pileCards : '<span class="bu-pempty">scarti</span>'}</button>${pile.length > 1 ? `<b class="bu-pn">${pile.length}</b>` : ''}</div></div>`;
}
function barHtml(ui, g) {
  const pid = me(ui);
  const sortBtn = `<button type="button" class="bu-sort" data-bu="sort" aria-label="Ordina per ${st.sort === 'seme' ? 'valore' : 'seme'}">${st.sort === 'seme' ? '♥♣ seme' : 'A-K valore'}</button>`;
  if (busyReplay(g)) return `<div class="bu-bar"><p class="bu-hint">${st.caption ? `<b style="color:${st.caption.color}">${ui.esc(st.caption.text)}</b>` : '…'}<small>Tocca il tavolo per vedere subito</small></p>${sortBtn}</div>`;
  if (g.status !== 'gioco') return `<div class="bu-bar"><p class="bu-hint">La mano è finita.</p>${sortBtn}</div>`;
  if (!B.isMyTurn(g, pid)) {
    const t = g.order[g.turn];
    const away = t !== PET && !online(ui, t) ? ' <small>(ha Nido chiuso: le arriva un avviso)</small>' : '';
    return `<div class="bu-bar"><p class="bu-hint">Tocca a <b style="color:${colorOf(ui, t)}">${seatName(ui, t)}</b>…${away}</p>${sortBtn}</div>`;
  }
  if (g.phase === 'pesca') {
    return `<div class="bu-bar bu-mineturn"><p class="bu-hint${st.hintErr ? ' bu-err' : ''}">${st.hint ? ui.esc(st.hint) : 'Tocca a te: pesca dal tallone o prendi tutti gli scarti.'}</p>${sortBtn}</div>
      <div class="bu-btns"><button type="button" class="btn" data-bu="stock">Pesca</button><button type="button" class="btn alt" data-bu="pile" ${g.pile.length ? '' : 'disabled'}>Prendi gli scarti</button></div>`;
  }
  const sel = [...st.sel];
  const meldOk = sel.length >= 3 && !!B.checkMeld(g, pid, sel).meld;
  const discOk = sel.length === 1 && !B.checkDiscard(g, pid, sel[0]);
  const hasTarget = sel.length && g.melds[pid].some((m, i) => B.checkAttach(g, pid, sel, i).meld);
  let hint = st.hint;
  if (!hint) {
    if (meldOk) hint = `Pronto: ${B.meldName(B.checkMeld(g, pid, sel).meld)}. Tocca Cala!`;
    else if (!sel.length) hint = 'Scegli le carte da calare (o da attaccare), poi scartane una.';
    else if (hasTarget && !meldOk) hint = 'Tocca una tua combinazione che si illumina per attaccare.';
    else if (sel.length === 1) hint = discOk ? 'Scarta questa carta per finire il turno.' : (B.checkDiscard(g, pid, sel[0]) || '');
    else if (!meldOk && sel.length >= 3) hint = B.checkMeld(g, pid, sel).err;
    else if (sel.length === 2) hint = 'Ne serve almeno un\'altra per calare.';
  }
  return `<div class="bu-bar bu-mineturn"><p class="bu-hint${st.hintErr ? ' bu-err' : ''}">${ui.esc(hint || '')}</p>${sortBtn}</div>
    <div class="bu-btns"><button type="button" class="btn" data-bu="meld" ${meldOk ? '' : 'disabled'}>Cala</button><button type="button" class="btn alt" data-bu="discard" ${discOk ? '' : 'disabled'}>Scarta</button>${sel.length ? '<button type="button" class="btn alt bu-clear" data-bu="clear" aria-label="Togli la scelta">×</button>' : ''}</div>`;
}
function topBar(ui, title, g) {
  return `<div class="bu-top"><b>${ui.esc(title)}</b>${g && g.startAt ? `<button type="button" class="bu-tb" data-bu="punti">Punti</button><button type="button" class="bu-tb" data-bu="regole" aria-label="Come si gioca">?</button>` : ''}<button type="button" class="bu-x" data-bu="x" aria-label="Chiudi">×</button></div>`;
}
function playView(ui, g) {
  const v = displayOf(g);
  const pid = me(ui);
  const others = g.order.filter(x => x !== pid);
  const mine = B.scoreOf(g, pid);
  const lvl = `<span class="bu-lvl">${petName(ui)} gioca ${B.LEVEL_LABEL[g.lvl | 0]}</span>`;
  return `${topBar(ui, 'Burraco', g)}
    <div class="bu-opps">${others.map(seat => oppHtml(ui, g, v, seat)).join('')}</div>
    <div class="bu-felt" data-bu-felt>${lvl}<div class="bu-melds">${meldsHtml(ui, g, v)}</div>${centerHtml(ui, g, v)}</div>
    <div class="bu-me"><span>Tu: <b>${v.hand[pid]}</b> carte</span><span class="bu-pz${v.pots[pid] ? '' : ' bu-taken'}">${POT(!v.pots[pid])} ${v.pots[pid] ? 'pozzetto da prendere' : 'pozzetto preso'}</span><span>${mine.table} punti in tavola</span></div>
    ${handHtml(ui, g)}
    ${barHtml(ui, g)}
    ${panelHtml(ui, g)}`;
}
// Il pannello dei punti (o delle regole, o "chiudere la partita?") sopra il tavolo.
function scoreTable(ui, g, final) {
  const rows = g.order.map(seat => {
    const sc = B.scoreOf(g, seat);
    const tot = final ? sc.total : sc.table;
    return `<tr style="--c:${colorOf(ui, seat)}"><th>${seatName(ui, seat)}</th><td>${sc.melds}</td><td>${sc.bonus ? `+${sc.bonus}` : '—'}</td>${final ? `<td>${sc.close ? '+100' : '—'}</td><td>${sc.pot ? sc.pot : '—'}</td><td>${sc.hand ? `−${sc.hand}` : '—'}</td>` : `<td>${g.hands[seat].length}</td><td><span class="bu-pz" title="${g.pots[seat] === null ? 'Pozzetto preso' : 'Pozzetto da prendere'}">${POT(g.pots[seat] === null)}</span></td>`}<td><b>${tot}</b></td></tr>`;
  }).join('');
  const head = final ? '<th></th><th>Carte</th><th>Burraco</th><th>Chiusura</th><th>Pozzetto</th><th>In mano</th><th>Totale</th>'
    : '<th></th><th>Carte</th><th>Burraco</th><th>In mano</th><th>Pozzetto</th><th>In tavola</th>';
  return `<table class="bu-score"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}
const RULES_HTML = `<ul class="bu-rules">
  <li><b>Al tuo turno</b>: pesca una carta dal tallone <i>oppure</i> prendi tutti gli scarti; cala o attacca; poi scarta una carta.</li>
  <li><b>Combinazioni</b>: tris (3+ carte dello stesso valore) e scale (3+ carte di fila dello stesso seme; l'asso sotto il 2 o sopra il re).</li>
  <li><b>Matte</b>: jolly e pinelle (i 2), al massimo una per combinazione. Un 2 al suo posto in una scala del suo seme non è una matta.</li>
  <li><b>Burraco</b>: una combinazione di 7 carte o più. Pulito (senza matta) 200, sporco 100.</li>
  <li><b>Pozzetto</b>: finite le carte, prendi il tuo pozzetto (11 carte). Per chiudere servono il pozzetto, un burraco e l'ultimo scarto (+100).</li>
  <li><b>Punti</b>: jolly 30, pinella 20, asso 15, dal K all'8 10, dal 7 al 3 5. A fine mano le carte in mano contano in negativo; senza pozzetto −100.</li>
  <li><b>In tre</b>: ognuno per sé, voi due e lui, 11 carte e un pozzetto a testa.</li></ul>`;
function panelHtml(ui, g) {
  if (!st.panel) return '';
  let body = '';
  if (st.panel === 'punti') body = `<h3>I punti in tavola</h3>${scoreTable(ui, g, false)}<p class="bu-note">A fine mano: + chiusura (100), − le carte in mano, − 100 a chi non ha preso il pozzetto.</p>
    <div class="bu-btns"><button type="button" class="btn alt" data-bu="esci">Chiudi la partita</button><button type="button" class="btn" data-bu="panel-x">Torna al tavolo</button></div>`;
  else if (st.panel === 'regole') body = `<h3>Come si gioca</h3>${RULES_HTML}<p class="bu-note">${levelLine(ui, g.lvl | 0)}</p><div class="bu-btns"><button type="button" class="btn" data-bu="panel-x">Torna al tavolo</button></div>`;
  else if (st.panel === 'esci') body = `<h3>Chiudere la partita?</h3><p>La partita finisce per tutti: si vedono i punti, ma niente premi né record. Per fare una pausa basta la ×: la partita resta salvata.</p>
    <div class="bu-btns"><button type="button" class="btn" data-bu="quit">Chiudi la partita</button><button type="button" class="btn alt" data-bu="panel-x">No, continuiamo</button></div>`;
  return `<div class="bu-panel" data-bu-panel><div class="bu-pbox">${body}</div></div>`;
}
// Il titolo della fine (testo semplice: endView lo scrive con ui.esc; con seatName i nomi venivano scritti due volte).
export function endTitle(ui, g) {
  const r = g.result || {}, pid = me(ui);
  const winners = r.winners || [];
  const one = winners.length === 1 ? winners[0] : null;
  return !r.why || r.why === 'chiusa' || r.why === 'ferma' ? 'Partita chiusa' : one === pid ? 'Hai vinto!' : one ? `Ha vinto ${rawName(ui, one)}!` : 'Pari!';
}
export function endView(ui, g) {
  const r = g.result || {}, pid = me(ui);
  const title = endTitle(ui, g);
  const lines = [];
  // "Un'altra mano" rifiutata (lui dorme, è fuori…): qui il fumetto non si vede, il perché va scritto nella schermata
  if (st.hintErr && st.hint) lines.push(`<b class="bu-enderr">${ui.esc(st.hint)}</b>`);
  if (r.why === 'chiusura' && r.closer) lines.push(`${r.closer === pid ? 'Hai chiuso tu' : `Ha chiuso ${seatName(ui, r.closer)}`}: +100.`);
  else if (WHY[r.why] && r.why !== 'chiusura') lines.push(WHY[r.why]);
  if (st.endLine && st.endLine.id === g.id) lines.push(`<i class="bu-petline">${petName(ui)}: «${ui.esc(st.endLine.text)}»</i>`);
  if (r.record === 'coppia') lines.push(`<span class="bu-rec">★ ${r.prev === null ? 'Il vostro primo record di coppia!' : 'Nuovo record di coppia!'}</span>`);
  else if (r.best === pid) lines.push('<span class="bu-rec">★ La tua mano migliore!</span>');
  const paws = r.paws && r.paws[pid];
  if (paws) lines.push(`<span class="bu-coins">${PAW} +${paws} ${paws === 1 ? 'zampetta' : 'zampette'}</span>`);
  else if (r.paws && pid in r.paws) lines.push('Le zampette del burraco per oggi sono finite: si gioca per la gloria!');
  const again = r.mode === 'tre' ? 'Un\'altra in tre' : 'Un\'altra mano';
  return `${topBar(ui, 'Burraco', null)}<div class="bu-end">
    <div class="bu-endtop"><span class="bu-av bu-avpet big" data-bu-pet data-size="big"></span><div><h3>${ui.esc(title)}</h3>${lines.map(l => `<p>${l}</p>`).join('')}</div></div>
    ${scoreTable(ui, g, true)}
    <div class="bu-endmelds">${g.order.map(seat => `<div class="bu-ms" style="--c:${colorOf(ui, seat)}"><span class="bu-ml">${seatName(ui, seat)}</span><div class="bu-mlist">${g.melds[seat].map((m, i) => meldHtml(ui, g, { hideMeld: new Set(), hideCard: new Set() }, seat, m, i, false, new Set())).join('') || '<span class="bu-none">niente in tavola</span>'}</div></div>`).join('')}</div>
    <div class="bu-btns"><button type="button" class="btn" data-bu="again" data-mode="${r.mode || g.mode}">${again}</button><button type="button" class="btn alt" data-bu="close">Chiudi</button></div></div>`;
}
function bigPetView(ui, title, html, buttons) {
  return `${topBar(ui, title, null)}<div class="bu-calm"><span class="bu-av bu-avpet big" data-bu-pet data-size="big"></span><div class="bu-msg">${html}<div class="bu-btns">${buttons}</div></div></div>`;
}
function view(ui) {
  const sc = screenOf(ui), g = sc.g;
  if (sc.v === 'invited') {
    return bigPetView(ui, 'Burraco', `<h3><b style="color:${colorOf(ui, g.host)}">${seatName(ui, g.host)}</b> ti invita a burraco: voi due e ${petName(ui)}!</h3>
      <p>${ui.esc(B.MODES.tre.desc)}</p><p class="muted" data-bu-count>L'invito vale ancora ${mmss(B.expiresIn(g, ui.now()))}.</p>`,
      `<button type="button" class="btn" data-bu="join" data-id="${g.id}">Gioco!</button><button type="button" class="btn alt" data-bu="decline" data-id="${g.id}">Non ora</button>`);
  }
  if (sc.v === 'waiting') {
    const o = g.guest;
    return bigPetView(ui, 'Burraco', `<h3>Aspettiamo ${seatName(ui, o)}…</h3><p>${online(ui, o) ? 'Ha Nido aperto: vede l\'invito subito.' : 'Ha Nido chiuso: arriva un avviso sul suo telefono.'}</p>
      <p class="muted" data-bu-count>L'invito scade tra ${mmss(B.expiresIn(g, ui.now()))}.</p>`,
      `<button type="button" class="btn alt" data-bu="cancel" data-id="${g.id}">Annulla l'invito</button><button type="button" class="btn alt" data-bu="again" data-mode="due">Intanto gioco contro lui</button>`);
  }
  if (sc.v === 'unanswered') {
    const msg = sc.why === 'no' ? `<h3>${seatName(ui, g.guest)} ora non può giocare.</h3><p>Riprovate quando siete liberi tutti e due.</p>` : `<h3>L'invito è scaduto.</h3><p>${seatName(ui, g.guest)} non ha risposto in tempo.</p>`;
    return bigPetView(ui, 'Burraco', msg, `<button type="button" class="btn" data-bu="again" data-mode="tre">Invita di nuovo</button><button type="button" class="btn alt" data-bu="again" data-mode="due">Gioco contro lui</button>`);
  }
  if (sc.v === 'play') return playView(ui, g);
  if (sc.v === 'end') return endView(ui, g);
  return '';
}
function stateKey(ui) {
  const sc = screenOf(ui), g = sc.g;
  if (!g) return sc.v;
  return [sc.v, g.id, g.status, g.mv, g.n, g.turn, g.phase, [...st.sel].join(','), st.sort, st.hint, st.panel, st.playing ? st.playing.n : 0, st.queue.length, st.endLine ? st.endLine.id : 0,
    st.freshUntil > nowMs() ? 1 : 0, st.sending ? 1 : 0, (ui.presence || []).join(',')].join(':');
}
function render(ui) {
  if (!st.open || !st.box) return;
  const g = gameNow(ui);
  if (g && g.startAt) takeLog(ui, g);
  const sc = screenOf(ui);
  if (sc.v === 'none') { close(ui); return; }
  // la mia mano è cambiata (mosse, nuova partita): via le carte scelte che non ci sono più
  if (g && g.hands && g.hands[me(ui)]) for (const c of [...st.sel]) if (!g.hands[me(ui)].includes(c)) st.sel.delete(c);
  const key = stateKey(ui);
  if (key !== st.key) {
    st.key = key;
    st.petKey = '';
    const scroll = st.box.querySelector('.bu-melds');
    const top = scroll ? scroll.scrollTop : 0;
    st.box.innerHTML = view(ui);
    const sc2 = st.box.querySelector('.bu-melds');
    if (sc2) sc2.scrollTop = top;
    const pile = st.box.querySelector('.bu-pile');
    if (pile) pile.scrollLeft = pile.scrollWidth;
  } else {
    const c = st.box.querySelector('[data-bu-count]');
    if (c && sc.g) c.textContent = sc.v === 'waiting' ? `L'invito scade tra ${mmss(B.expiresIn(sc.g, ui.now()))}.` : `L'invito vale ancora ${mmss(B.expiresIn(sc.g, ui.now()))}.`;
  }
  drawPet(ui);
  // la fine appena arrivata (senza racconto: l'ho chiusa io): la festa o i complimenti di lui
  if (sc.v === 'end' && sc.g.result && st.endTold !== sc.g.id) {
    if (ui.now() - (sc.g.endedAt || 0) < 20e3) endFx(ui, sc.g); else st.endTold = sc.g.id;
  }
}

// ---------- la fine ----------
function endFx(ui, g) {
  st.endTold = g.id;
  const r = g.result || {};
  if (!r.winners || r.why === 'chiusa' || r.why === 'ferma') return;
  const petWon = r.winners.includes(PET), iWon = r.winners.includes(me(ui));
  if (iWon) ui.sfx.love(); else ui.sfx.happy();
  const humans = (r.order || g.order).filter(x => x !== PET).length;
  // nella schermata della fine il suo commento è una riga sotto il titolo (il fumetto lì non ci sta)
  st.endLine = { id: g.id, text: petWon ? pick(LINES.petWins) : pick(humans > 1 ? LINES.petLoses : LINES.petLosesOne) };
  st.react = { expr: petWon ? 'love' : 'happy', until: nowMs() + 2600 };
  st.key = ''; render(ui);
  setTimeout(() => { if (st.open) { st.petKey = ''; drawPet(ui); } }, 2650);
  if (r.paws && r.paws[me(ui)]) setTimeout(() => { if (st.open) ui.sfx.coin(); }, 500);
}

// ---------- le azioni ----------
async function send(ui, type, args) {
  if (st.sending) return null;
  st.sending = true;
  const r = await ui.act(type, args, true);
  st.sending = false;
  if (!r || !r.ok) {
    st.hint = (r && r.say) || 'Adesso non si può: riprova tra poco.';
    st.hintErr = true;
    ui.sfx.no();
    setTimeout(() => { if (st.hintErr) { st.hint = ''; st.hintErr = false; st.key = ''; render(ui); } }, 3200);
  } else { st.hint = ''; st.hintErr = false; }
  st.key = ''; render(ui);
  return r;
}
async function draw(ui, from) {
  const g = gameNow(ui);
  if (!g || !B.isMyTurn(g, me(ui)) || g.phase !== 'pesca' || busyReplay(g)) return;
  if (from === 'pile' && !g.pile.length) return;
  const r = await send(ui, 'burraco.draw', { id: g.id, mv: g.mv, from });
  if (r && r.ok) {
    st.fresh = new Set(r.cards || []); st.freshUntil = nowMs() + 2600;
    ui.sfx.pop();
    setTimeout(() => { if (st.open) { st.key = ''; render(ui); } }, 2700);
  }
}
async function onButton(ui, b) {
  const a = b.dataset.bu, g = gameNow(ui);
  ui.sfx.tap();
  if (a === 'x' || a === 'close') { close(ui); return; }
  if (a === 'sort') { st.sort = st.sort === 'seme' ? 'valore' : 'seme'; if (ui.store) ui.store.set(SORT_KEY, st.sort); st.key = ''; render(ui); return; }
  if (a === 'punti' || a === 'regole') { st.panel = st.panel === a ? null : a; st.key = ''; render(ui); return; }
  if (a === 'panel-x') { st.panel = null; st.key = ''; render(ui); return; }
  if (a === 'esci') { st.panel = 'esci'; st.key = ''; render(ui); return; }
  if (a === 'quit') { st.panel = null; if (g) await send(ui, 'burraco.leave', { id: g.id }); return; }
  if (a === 'clear') { st.sel.clear(); st.hint = ''; st.key = ''; render(ui); return; }
  if (a === 'stock' || a === 'pile') { await draw(ui, a); return; }
  if (a === 'join') {
    b.disabled = true;
    const r = await ui.act('burraco.join', { id: +b.dataset.id }, true);
    if (!r || !r.ok) speak(ui, (r && r.say) || 'L\'invito non c\'è più.', 2400); else ui.sfx.happy();
    st.key = ''; render(ui); return;
  }
  if (a === 'decline' || a === 'cancel') { st.dismissed.add(`i${b.dataset.id}`); await ui.act('burraco.leave', { id: +b.dataset.id }, true); close(ui); return; }
  if (a === 'again') { b.disabled = true; await invite(ui, b.dataset.mode); return; }
  if (!g || !B.isMyTurn(g, me(ui)) || busyReplay(g)) return;
  const sel = [...st.sel];
  if (a === 'meld') {
    const chk = B.checkMeld(g, me(ui), sel);
    if (!chk.meld) { st.hint = chk.err; st.hintErr = true; st.key = ''; render(ui); return; }
    const r = await send(ui, 'burraco.meld', { id: g.id, mv: g.mv, cards: sel });
    if (r && r.ok) { st.sel.clear(); meldFx(ui, r); }
    return;
  }
  if (a === 'discard') {
    if (sel.length !== 1) return;
    const err = B.checkDiscard(g, me(ui), sel[0]);
    if (err) { st.hint = err; st.hintErr = true; st.key = ''; render(ui); return; }
    const r = await send(ui, 'burraco.discard', { id: g.id, mv: g.mv, card: sel[0] });
    if (r && r.ok) { st.sel.clear(); ui.sfx.tap(); if (r.pot) speak(ui, 'Il tuo pozzetto arriva al prossimo turno!', 2200); }
  }
}
function meldFx(ui, r) {
  if (r.burraco) { ui.sfx.love(); react(ui, 'love', 1500, 'Che burraco!'); }
  else ui.sfx.happy();
  if (r.pot) { speak(ui, 'Pozzetto preso al volo!', 2000); st.freshUntil = nowMs() + 2600; const g = gameNow(ui); if (g) st.fresh = new Set(g.hands[me(ui)]); setTimeout(() => { if (st.open) { st.key = ''; render(ui); } }, 2700); }
}
async function attachTo(ui, i) {
  const g = gameNow(ui);
  if (!g || !B.isMyTurn(g, me(ui)) || g.phase !== 'gioca' || busyReplay(g)) return;
  const sel = [...st.sel];
  if (!sel.length) { st.hint = 'Prima scegli le carte da attaccare.'; st.hintErr = false; st.key = ''; render(ui); return; }
  const chk = B.checkAttach(g, me(ui), sel, i);
  if (!chk.meld) { st.hint = chk.err; st.hintErr = true; ui.sfx.no(); st.key = ''; render(ui); return; }
  const r = await send(ui, 'burraco.attach', { id: g.id, mv: g.mv, cards: sel, to: i });
  if (r && r.ok) { st.sel.clear(); meldFx(ui, r); }
}
function tapCard(ui, c) {
  const g = gameNow(ui);
  if (!g || g.status !== 'gioco') return;
  if (st.sel.has(c)) st.sel.delete(c); else st.sel.add(c);
  st.hint = ''; st.hintErr = false;
  ui.sfx.tap();
  st.key = ''; render(ui);
}

// ---------- aprire e chiudere ----------
function ensureOverlay(ui) {
  if (st.ov) return;
  const ov = document.createElement('div');
  ov.className = 'bu-ov';
  ov.hidden = true;
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', 'Burraco');
  ov.innerHTML = '<div class="bu-box"></div>';
  document.body.appendChild(ov);
  st.ov = ov;
  st.box = ov.firstChild;
  ov.addEventListener('click', (e) => {
    const t = e.target;
    const g = gameNow(ui);
    if (g && busyReplay(g) && t.closest && t.closest('[data-bu-felt], .bu-opps, .bu-bar, .bu-hand')) { skipReplay(ui); return; }
    const card = t.closest && t.closest('[data-card]');
    if (card) { tapCard(ui, +card.dataset.card); return; }
    const meld = t.closest && t.closest('[data-meld]');
    if (meld) { attachTo(ui, +meld.dataset.meld); return; }
    const b = t.closest && t.closest('[data-bu]');
    if (!b || b.disabled) return;
    onButton(ui, b);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.open) { st.key = ''; render(ui); } });
}
export function openTable(ui) {
  if (typeof document === 'undefined') return;
  ensureOverlay(ui);
  hidePop();
  if (ui.closeSheet) ui.closeSheet();
  st.open = true; st.key = ''; st.panel = null; st.hint = ''; st.hintErr = false;
  if (ui.store) { const s = ui.store.get(SORT_KEY); if (s === 'seme' || s === 'valore') st.sort = s; }
  st.ov.hidden = false;
  render(ui);
  clearInterval(st.timer);
  st.timer = setInterval(() => { if (st.open && !document.hidden) render(ui); }, 1000);
}
function close(ui) {
  if (st.open && ui) { const note = roomNote(ui); if (note) st.dismissed.add(note.key); } // appena chiuso il tavolo: niente "tocca a te" nella stanza
  st.open = false; st.panel = null;
  clearTimeout(st.playTimer); st.playing = null; st.queue = [];
  if (st.ov) st.ov.hidden = true;
  clearInterval(st.timer); st.timer = null;
  if (ui && ui.wake) ui.wake(300);
}
// Un "no" del server da far leggere: nella barra del tavolo e nella schermata della fine (dove il fumetto è nascosto).
export function showError(ui, msg) {
  st.hint = msg; st.hintErr = true;
  const tm = setTimeout(() => { if (st.hintErr && st.hint === msg) { st.hint = ''; st.hintErr = false; st.key = ''; render(ui); } }, 3600);
  if (tm && tm.unref) tm.unref(); // solo in Node (test)
}
async function invite(ui, mode) {
  st.sel.clear(); st.queue = []; st.playing = null; st.endTold = 0;
  const r = await ui.act('burraco.invite', { mode }, true);
  if (!r || !r.ok) {
    const msg = (r && r.say) || 'Adesso non si può: riprova tra poco.';
    if (st.open) { showError(ui, msg); speak(ui, msg, 2600); st.key = ''; render(ui); } else ui.say(msg);
    if (r && r.busy) openTable(ui);
    return;
  }
  ui.sfx.happy();
  st.logGame = r.id; st.logSeen = 0; // si racconta dall'inizio (lui può aver già giocato il primo turno)
  openTable(ui);
}

// ---------- il foglio: in tre, contro lui, record e regole ----------
function lobbyHtml(ui) {
  const s = ui.s, t = ui.now(), pid = me(ui), esc = ui.esc;
  const P = partnerOf(ui), g = gameNow(ui), inv = B.inviteFor(s, pid, t);
  const best = B.bestOf(s), played = B.playedOf(s), wins = B.winsOf(s);
  let head = '';
  if (inv) head = `<div class="bu-banner"><span><b style="color:${colorOf(ui, inv.host)}">${seatName(ui, inv.host)}</b> ti ha invitato a burraco!</span><button type="button" class="btn" data-bul="join" data-id="${inv.id}">Gioco!</button></div>`;
  else if (g && B.isOpen(g, t) && g.order.includes(pid)) head = `<div class="bu-banner"><span>${g.status === 'invito' ? 'Il tuo invito aspetta una risposta.' : 'C\'è una partita in corso.'}</span><button type="button" class="btn" data-bul="resume">Torna</button></div>`;
  else if (g && B.isOpen(g, t)) head = `<div class="bu-banner"><span>${seatName(ui, g.host)} sta giocando con ${petName(ui)}: aspetta la fine della mano.</span></div>`;
  const lvl = B.cpuLevel(s, t);
  const recs = [];
  if (best.coppia) recs.push(`Record di coppia: <b>${best.coppia.v}</b> punti`);
  if (best.mano) recs.push(`La mano migliore: <b>${best.mano.v}</b> (${seatName(ui, best.mano.pid)})`);
  const w = Object.entries(wins).filter(([, n]) => n > 0).map(([k, n]) => `${seatName(ui, k)} ${n}`).join(' · ');
  if (w) recs.push(`Vittorie: ${w}`);
  const left = B.pawsLeft(s, t, pid);
  return `<h2>Burraco</h2><p class="muted">Tris e scale, le matte, il pozzetto e un burraco per chiudere. ${levelLine(ui, lvl)}</p>${head}
    <div class="bu-modes">
      <div class="bu-mode"><span class="bu-art">${ICON}</span><div><b>In tre</b><small>${esc(B.MODES.tre.desc)}</small>
        <div class="bu-gb">${P ? `<button type="button" class="btn" data-bul="tre">Invita ${seatName(ui, P)}</button>` : '<small class="bu-r">Quando arriva l\'altra persona del nido.</small>'}</div></div></div>
      <div class="bu-mode"><span class="bu-art">${ICON}</span><div><b>Tu contro lui</b><small>${esc(B.MODES.due.desc)}</small><div class="bu-gb"><button type="button" class="btn${P ? ' alt' : ''}" data-bul="due">Gioca</button></div></div></div>
    </div>
    ${recs.length ? `<p class="bu-recs">${recs.join('<br>')}</p>` : '<p class="muted">Ancora nessuna partita: il primo record è vostro!</p>'}
    <p class="muted bu-today">${PAW} ${left > 0 ? `A fine mano ${B.RULES.paws} zampette a testa, ${B.RULES.winPaws} a chi vince: oggi ancora ${left}.` : 'Le zampette del burraco di oggi le hai già vinte: si gioca per il record!'}</p>
    <details class="bu-how"><summary>Come si gioca</summary>${RULES_HTML}</details>`;
}
export function openLobby(ui) {
  if (!ui.s || !ui.me) return;
  if (!petReadyFor(ui)) { ui.say(ui.s.pet && ui.s.pet.away ? 'È fuori: giocate quando torna.' : 'Prima deve nascere.'); return; }
  ui.openSheet(lobbyHtml(ui), 'burraco');
  const body = $('sheetBody');
  if (!body) return;
  body.querySelectorAll('[data-bul]').forEach(b => b.addEventListener('click', async () => {
    ui.sfx.tap();
    const a = b.dataset.bul;
    if (a === 'resume') { openTable(ui); return; }
    if (a === 'join') {
      b.disabled = true;
      const r = await ui.act('burraco.join', { id: +b.dataset.id }, true);
      if (r && r.ok) { ui.sfx.happy(); openTable(ui); } else { ui.closeSheet(); ui.say((r && r.say) || 'L\'invito non c\'è più.'); }
      return;
    }
    b.disabled = true;
    ui.closeSheet();
    await invite(ui, a);
  }));
}

// ---------- gli avvisi nella stanza: l'invito e "tocca a te" ----------
function hidePop() {
  clearTimeout(st.popTimer);
  if (st.pop) { st.pop.remove(); st.pop = null; }
  st.popKey = null;
}
function showPop(ui, key, html, color, goLabel, onGo, noLabel, onNo) {
  const stage = $('stage');
  if (!stage) return;
  hidePop();
  const el = document.createElement('div');
  el.className = 'bu-pop';
  el.setAttribute('role', 'status');
  el.style.setProperty('--c', color || '#8a5cf6');
  el.innerHTML = `<span class="bu-pa">${ICON}</span><span class="bu-pt">${html}</span>
    <span class="bu-pb"><button type="button" class="btn" data-pop="go">${ui.esc(goLabel)}</button>${noLabel ? `<button type="button" class="btn alt" data-pop="no">${ui.esc(noLabel)}</button>` : ''}</span>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pop]');
    if (!b) return;
    ui.sfx.tap();
    st.dismissed.add(key);
    hidePop();
    if (b.dataset.pop === 'go') onGo(); else if (onNo) onNo();
  });
  stage.appendChild(el);
  st.pop = el; st.popKey = key;
  st.popTimer = setTimeout(hidePop, 60000);
}
// Che avviso serve adesso nella stanza (o null).
function roomNote(ui) {
  const s = ui.s, g = gameNow(ui), pid = me(ui), t = ui.now();
  if (!g) return null;
  const inv = B.inviteFor(s, pid, t);
  if (inv) return { key: `i${inv.id}`, html: `<b>${seatName(ui, inv.host)}</b> ti invita a burraco: voi due e ${petName(ui)}!`, color: colorOf(ui, inv.host), go: 'Gioco!', no: 'Non ora', invite: inv };
  if (g.status === 'gioco' && B.isMyTurn(g, pid)) return { key: `t${g.id}:${g.mv}`, html: `Tocca a te a burraco!${g.order.length > 2 ? ' Gli altri ti aspettano.' : ` ${petName(ui)} ti aspetta.`}`, color: '#8a5cf6', go: 'Al tavolo', no: 'Dopo' };
  if (freshEnd(ui, g)) return { key: `e${g.id}`, html: 'La mano di burraco è finita: vieni a vedere i punti!', color: '#8a5cf6', go: 'Vedi', no: 'Dopo' };
  return null;
}
// Una mano appena finita (negli ultimi 10 minuti) che questo telefono non ha ancora visto.
const freshEnd = (ui, g) => !!g && g.status === 'fine' && !!g.startAt && !!g.result && g.order.includes(me(ui)) && st.endTold !== g.id && ui.now() - (g.endedAt || 0) < 10 * 60e3;

// ---------- il Diario ----------
function diaryHtml(ui) {
  const s = ui.s, best = B.bestOf(s), played = B.playedOf(s), wins = B.winsOf(s), L = B.lastOf(s);
  const rows = [
    ['Record di coppia', best.coppia ? `${best.coppia.v} punti (in tre, voi due insieme)` : '—'],
    ['La mano migliore', best.mano ? `${best.mano.v} punti, ${seatName(ui, best.mano.pid)}` : '—'],
    ['Partite', `${played.tre} in tre · ${played.due} contro lui`],
    ['Vittorie', Object.entries(wins).filter(([, n]) => n > 0).map(([k, n]) => `${seatName(ui, k)} ${n}`).join(' · ') || '—'],
  ].map(([l, v]) => `<div class="gd-row"><div><b>${l}</b><small>${v}</small></div></div>`).join('');
  const last = L && L.winners && L.why !== 'chiusa' && L.why !== 'ferma' ? `<p class="muted">L'ultima: ${L.winners.length === 1 ? `ha vinto ${seatName(ui, L.winners[0])}` : 'pari'}${L.mode === 'tre' ? ', in tre' : ', contro lui'}.</p>` : '';
  return `<div class="gd-list">${rows}</div>${last}<p class="muted">${levelLine(ui, B.cpuLevel(s, ui.now()))}</p>`;
}

// ---------- CSS ----------
const CSS = `
.bu-ov { position: fixed; inset: 0; z-index: 50; background: radial-gradient(ellipse at 50% 28%, #429a72 0%, #287c5f 51%, #174e43 100%); color: #fff;
  display: flex; justify-content: center; animation: buIn .22s ease-out; -webkit-user-select: none; user-select: none; }
.bu-ov::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .14; background: radial-gradient(circle, #fff 0 .7px, transparent 1px) 0 0 / 8px 8px; }
.bu-ov[hidden] { display: none; }
@keyframes buIn { from { opacity: 0; transform: scale(.98); } }
.bu-box { position: relative; width: 100%; max-width: 560px; height: 100%; display: flex; flex-direction: column; gap: 6px; --cw: clamp(44px, 12.4vw, 62px);
  padding: calc(env(safe-area-inset-top, 0px) + 8px) 10px calc(env(safe-area-inset-bottom, 0px) + 8px); box-sizing: border-box; }
.bu-top { display: flex; align-items: center; gap: 8px; min-height: 42px; }
.bu-top > b { font: 600 22px/1.1 Fredoka, Nunito, sans-serif; flex: 1; }
.bu-tb { border: 1px solid rgba(255,244,206,.3); border-radius: 99px; background: linear-gradient(160deg, rgba(4,42,38,.68), rgba(15,77,64,.55)); color: #fff; font: 800 14px Nunito, sans-serif; min-height: 36px; padding: 0 14px; box-shadow: inset 0 1px rgba(255,255,255,.13), 0 3px 0 rgba(7,46,41,.3); }
.bu-x { width: 40px; height: 40px; border: 0; border-radius: 50%; background: rgba(255,255,255,.92); font-size: 24px; line-height: 1; color: #6b5674; flex: none; }
.bu-opps { display: flex; gap: 8px; }
.bu-opp { flex: 1 1 0; min-width: 0; display: flex; align-items: center; gap: 8px; background: rgba(0,0,0,.18); border-radius: 18px; padding: 5px 10px 5px 5px; border: 2px solid transparent; transition: border-color .2s; }
.bu-opp.bu-turn { border-color: #ffc23d; background: rgba(0,0,0,.28); }
.bu-av { position: relative; width: 38px; height: 38px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font: 800 16px Nunito, sans-serif; border: 2px solid #fff; flex: none; }
.bu-avpet { background: #fff6f8; border-color: #fff; overflow: visible; }
.bu-avpet svg { width: 48px; height: 48px; margin-top: -10px; display: block; overflow: visible; }
.bu-avpet.bu-hop svg { animation: buHop .5s ease-out; }
@keyframes buHop { 40% { transform: translateY(-8px); } }
.bu-say { position: absolute; left: 38px; top: -6px; width: max-content; max-width: min(200px, 46vw); background: #fff; color: ${INK}; border-radius: 12px; padding: 4px 9px; font: 800 13px/1.25 Nunito, sans-serif;
  box-shadow: 0 3px 0 rgba(0,0,0,.16); z-index: 5; animation: buSay .25s ease-out; }
@keyframes buSay { from { transform: scale(.6); opacity: 0; } }
.bu-oi { min-width: 0; }
.bu-oi b { display: block; font: 600 15px/1.15 Fredoka, Nunito, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bu-oi b em { font: 800 10.5px Nunito, sans-serif; font-style: normal; background: #ffc23d; color: ${INK}; border-radius: 99px; padding: 1px 6px; vertical-align: 2px; }
.bu-oi small { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 13px; }
.bu-cnt { display: inline-flex; align-items: center; gap: 3px; }
.bu-cnt svg { width: 11px; height: 15px; }
.bu-pz { display: inline-flex; align-items: center; gap: 4px; }
.bu-pz svg { width: 20px; height: 16px; }
.bu-pts::before { content: '★ '; color: #ffc23d; }
.bu-felt { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; border-radius: 22px; padding: 6px 6px 8px;
  background: radial-gradient(circle at 48% 12%, rgba(252,255,234,.18), transparent 54%),
    repeating-linear-gradient(45deg, rgba(255,255,255,.035) 0 1px, transparent 1px 5px),
    radial-gradient(circle at 50% 55%, #388c70, #176653 78%, #115145);
  border: 1px solid rgba(255,240,201,.55); box-shadow: inset 0 0 0 3px rgba(255,255,255,.12), inset 0 0 0 7px rgba(12,75,60,.55), inset 0 10px 30px rgba(0,0,0,.13), 0 5px 0 rgba(16,54,46,.45); }
.bu-felt::before { content: ''; position: absolute; inset: 12px; border: 1px dashed rgba(255,226,160,.28); border-radius: 15px; pointer-events: none; }
.bu-lvl { position: absolute; right: 10px; top: -3px; transform: translateY(-50%); font: 800 10.5px Nunito, sans-serif; letter-spacing: .04em; text-transform: uppercase; color: rgba(255,255,255,.7); }
.bu-melds { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 6px; padding: 4px 2px; -webkit-overflow-scrolling: touch; }
.bu-ms { border-left: 4px solid var(--c); padding-left: 6px; }
.bu-ml { display: flex; align-items: baseline; gap: 8px; font: 600 14px Fredoka, Nunito, sans-serif; }
.bu-ml em { font: 800 11.5px Nunito, sans-serif; font-style: normal; opacity: .8; }
.bu-mlist { display: flex; flex-wrap: wrap; gap: 6px 8px; padding-top: 3px; }
.bu-none { font-size: 13px; font-weight: 700; opacity: .7; }
.bu-meld { position: relative; display: block; height: calc(var(--mw, 34px) * 1.4); width: calc(var(--mw, 34px) + (var(--n) - 1) * 15px); border: 0; padding: 0; background: none;
  border-radius: 6px; flex: none; --mw: 34px; }
.bu-mc { position: absolute; top: 0; left: calc(var(--k) * 15px); width: var(--mw); }
.bu-mc svg { width: 100%; height: auto; display: block; }
.bu-meld.bu-can { outline: 3px solid #ffc23d; outline-offset: 2px; animation: buCan 1.1s ease-in-out infinite; }
@keyframes buCan { 50% { outline-color: #fff3c4; } }
.bu-meld.bu-clean { box-shadow: 0 0 0 3px #ffc23d; }
.bu-meld.bu-dirty { box-shadow: 0 0 0 3px #d6dbe6; }
.bu-btag { position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%); z-index: 3; font: 800 9.5px Nunito, sans-serif; font-style: normal; white-space: nowrap;
  background: #ffc23d; color: ${INK}; border-radius: 99px; padding: 1px 6px; text-transform: uppercase; letter-spacing: .03em; }
.bu-dirty .bu-btag { background: #e8ebf2; }
.bu-fresh .bu-mc { animation: buFresh .6s ease-out; }
.bu-mc.bu-mnew { animation: buFresh .6s ease-out; filter: drop-shadow(0 0 4px #ffc23d); }
@keyframes buFresh { from { transform: translateY(-14px) scale(1.1); opacity: 0; } }
.bu-center { display: flex; align-items: center; gap: 12px; padding: 4px 4px 0; min-height: 70px; }
.bu-stock { position: relative; width: 46px; border: 0; padding: 0; background: none; flex: none; border-radius: 8px; }
.bu-stock svg { width: 100%; height: auto; display: block; filter: drop-shadow(2px 3px 0 rgba(0,0,0,.25)); }
.bu-stock b { position: absolute; right: -6px; bottom: -4px; background: #fff; color: ${INK}; border-radius: 99px; padding: 1px 6px; font: 800 12px Nunito, sans-serif; }
.bu-pile { position: relative; flex: 1; min-width: 0; height: calc(var(--cw) * 1.4 * .82); border: 2px dashed rgba(255,236,191,.44); border-radius: 12px; background: rgba(7,52,43,.32);
  padding: 4px; overflow-x: auto; overflow-y: hidden; display: block; text-align: left; color: #fff; }
.bu-pile .bu-pc { position: absolute; top: 4px; left: calc(4px + var(--k) * 17px); width: calc(var(--cw) * .82); }
.bu-pile .bu-pc svg { width: 100%; height: auto; display: block; filter: drop-shadow(1px 2px 0 rgba(0,0,0,.2)); }
.bu-pempty { display: grid; place-items: center; height: 100%; font-weight: 800; opacity: .6; }
.bu-pw { position: relative; flex: 1; min-width: 0; display: flex; }
.bu-pn { position: absolute; right: -4px; top: -8px; z-index: 3; background: #fff; color: ${INK}; border-radius: 99px; padding: 1px 7px; font: 800 12px Nunito, sans-serif; }
.bu-glow { box-shadow: 0 0 0 3px #ffc23d, 0 0 16px rgba(255,194,61,.6); animation: buCan 1.1s ease-in-out infinite; }
.bu-stock.bu-glow { box-shadow: none; filter: drop-shadow(0 0 6px #ffc23d); }
.bu-drop { animation: buDrop .5s cubic-bezier(.2,.9,.3,1.2); }
@keyframes buDrop { from { transform: translateY(-40px) rotate(-12deg); opacity: 0; } }
.bu-me { display: flex; gap: 10px; align-items: center; justify-content: center; font-size: 12.5px; font-weight: 800; color: rgba(255,255,255,.85); flex-wrap: wrap; }
.bu-me .bu-pz svg { width: 17px; height: 14px; }
.bu-hand { display: flex; flex-direction: column; gap: 0; padding: 12px 2px 0; }
.bu-hand.bu-empty { min-height: 40px; align-items: center; justify-content: center; font-weight: 800; opacity: .7; }
.bu-row { position: relative; height: calc(var(--cw) * 1.4 * .78); width: min(100%, calc(var(--cw) + (var(--n) - 1) * (var(--cw) + 4px))); margin: 0 auto; }
.bu-row:last-child { height: calc(var(--cw) * 1.4 + 4px); }
.bu-hc { position: absolute; top: 0; left: calc(min(var(--cw) + 4px, (100% - var(--cw)) / max(1, var(--n) - 1)) * var(--i)); width: var(--cw); border: 0; padding: 0;
  background: none; border-radius: 7px; transition: transform .15s ease-out; touch-action: manipulation; }
.bu-hc svg { width: 100%; height: auto; display: block; filter: drop-shadow(0 1px 0 rgba(255,255,255,.15)) drop-shadow(1px 3px 2px rgba(0,0,0,.28)); }
.bu-hc.bu-sel { transform: translateY(-12px); }
.bu-hc.bu-sel svg { filter: drop-shadow(0 0 0 #ffc23d) drop-shadow(0 0 3px #ffc23d) drop-shadow(0 0 2px #ffc23d); }
.bu-hc.bu-new svg { animation: buNew 2.4s ease-out; }
@keyframes buNew { 0%, 60% { filter: drop-shadow(0 0 6px #fff) drop-shadow(0 0 3px #ffc23d); } }
.bu-bar { display: flex; align-items: center; gap: 8px; min-height: 40px; }
.bu-hint { flex: 1; margin: 0; font-size: 14px; line-height: 1.25; font-weight: 700; }
.bu-hint small { display: block; font-size: 12px; opacity: .75; }
.bu-hint.bu-err { color: #ffe08a; }
.bu-sort { border: 0; border-radius: 99px; background: rgba(0,0,0,.22); color: #fff; font: 800 12.5px Nunito, sans-serif; min-height: 34px; padding: 0 11px; flex: none; }
.bu-btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.bu-btns .btn { min-height: 46px; padding: 0 18px; font-size: 16px; }
.bu-bar + .bu-btns .btn { flex: 1 1 0; }
.bu-bar + .bu-btns .btn.bu-clear { flex: 0 0 46px; padding: 0; font-size: 22px; }
.bu-ov .btn.alt { background: #fff; }
.bu-pbox .btn.alt, .bu-end .btn.alt, .bu-msg .btn.alt { background: #ffe1e8; }
.bu-score td .bu-pz svg { width: 20px; height: 16px; vertical-align: middle; }
.bu-ov .btn:disabled { opacity: .45; }
.bu-panel { position: absolute; inset: 0; z-index: 8; background: rgba(20,40,30,.55); display: grid; place-items: center; padding: 16px; }
.bu-pbox { background: linear-gradient(150deg, #fffdf6, #ffefe1); color: ${INK}; border: 1px solid #e8d0bc; border-radius: 24px; padding: 16px; max-width: 460px; width: 100%; max-height: 90%; overflow: auto; box-shadow: 0 8px 0 rgba(0,0,0,.2); }
.bu-pbox h3 { margin: 0 0 8px; font: 600 21px/1.15 Fredoka, Nunito, sans-serif; }
.bu-note { color: #6b5674; font-size: 13.5px; margin: 8px 0; }
.bu-score { width: 100%; border-collapse: collapse; font-size: 13.5px; text-align: center; }
.bu-score th, .bu-score td { padding: 6px 3px; border-bottom: 1px solid #f1e3f7; }
.bu-score thead th { font-size: 11px; color: #6b5674; font-weight: 800; }
.bu-score tbody th { text-align: left; color: var(--c); font: 600 14.5px Fredoka, Nunito, sans-serif; }
.bu-rules { margin: 0; padding-left: 18px; font-size: 14px; line-height: 1.35; }
.bu-rules li { margin-bottom: 6px; }
.bu-end { flex: 1; min-height: 0; overflow-y: auto; background: #fff; color: ${INK}; border-radius: 24px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.bu-endtop { display: flex; align-items: center; gap: 12px; }
.bu-endtop h3 { margin: 0 0 4px; font: 600 24px/1.1 Fredoka, Nunito, sans-serif; }
.bu-endtop p { margin: 0 0 3px; font-size: 14.5px; }
.bu-av.big { width: 86px; height: 86px; flex: none; }
.bu-av.big svg { width: 104px; height: 104px; margin-top: -18px; }
.bu-calm .bu-av.big .bu-say, .bu-endtop .bu-say { left: 50%; top: -14px; translate: -50% 0; text-align: center; }
/* lui nella colonna di destra (in tre, per chi è stato invitato): il fumetto si apre verso sinistra, dentro lo schermo */
.bu-opp + .bu-opp .bu-say { left: auto; right: 30px; }
.bu-end .bu-ms { color: ${INK}; }
.bu-end .bu-meld { --mw: 30px; }
.bu-petline { display: block; color: #6b4fb8; font-weight: 800; font-size: 14px; }
.bu-enderr { color: #b3123a; }
.bu-endtop .bu-say { display: none; }
.bu-rec { display: inline-block; background: #ffc23d; border-radius: 99px; padding: 2px 10px; font-weight: 800; }
.bu-coins { display: inline-flex; align-items: center; gap: 4px; color: #a86a00; font-weight: 800; }
.bu-calm { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; }
.bu-msg { background: #fff; color: ${INK}; border-radius: 24px; padding: 16px; text-align: center; max-width: 360px; box-shadow: 0 6px 0 rgba(0,0,0,.18); }
.bu-msg h3 { margin: 0 0 6px; font: 600 21px/1.15 Fredoka, Nunito, sans-serif; }
.bu-msg p { margin: 0 0 8px; }
.bu-pop { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 6; background: #fff; color: ${INK}; border-radius: 20px; padding: 10px 12px; display: grid;
  grid-template-columns: 40px 1fr; align-items: center; gap: 4px 10px; box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 3px solid var(--c); animation: buPopIn .4s cubic-bezier(.3,1.4,.5,1); }
@keyframes buPopIn { from { transform: translateY(-16px) scale(.96); opacity: 0; } }
.bu-pa svg { width: 40px; height: 40px; display: block; }
.bu-pt { font-size: 15px; line-height: 1.3; font-weight: 700; }
.bu-pb { grid-column: 2; display: flex; gap: 8px; }
.bu-pb .btn { min-height: 40px; padding: 0 16px; font-size: 15px; }
#sheet[data-kind="burraco"] .bu-modes { display: grid; gap: 10px; margin: 10px 0 6px; }
.bu-mode { display: grid; grid-template-columns: 56px 1fr; gap: 12px; align-items: start; background: #f6f0ff; border: 2px solid #e6dcf7; border-radius: 20px; padding: 12px; }
.bu-art { width: 56px; height: 56px; border-radius: 16px; background: #fff; display: grid; place-items: center; }
.bu-art svg { width: 46px; height: 46px; }
.bu-mode b { font: 600 18px/1.15 Fredoka, Nunito, sans-serif; display: block; }
.bu-mode small { display: block; color: #6b5674; font-size: 14px; line-height: 1.3; margin-top: 2px; }
.bu-gb { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.bu-gb .btn { min-height: 42px; padding: 0 16px; font-size: 15px; }
.bu-banner { display: flex; align-items: center; gap: 10px; background: #fff0c2; border-radius: 16px; padding: 10px 12px; font-weight: 700; margin: 8px 0; }
.bu-banner span { flex: 1; line-height: 1.3; }
.bu-banner .btn { min-height: 40px; padding: 0 16px; }
.bu-recs { background: #fff6f8; border-radius: 16px; padding: 10px 12px; line-height: 1.5; font-size: 14.5px; }
.bu-today { display: flex; align-items: center; gap: 6px; color: #a86a00 !important; }
.bu-how summary { font-weight: 800; cursor: pointer; padding: 6px 0; }
@media (min-height: 760px) { .bu-meld { --mw: 38px; } .bu-mc { left: calc(var(--k) * 16px); } .bu-meld { width: calc(var(--mw) + (var(--n) - 1) * 16px); } }
@media (prefers-reduced-motion: reduce) {
  .bu-ov, .bu-meld.bu-can, .bu-glow, .bu-fresh .bu-mc, .bu-mc.bu-mnew, .bu-drop, .bu-hc.bu-new svg, .bu-avpet.bu-hop svg, .bu-pop, .bu-say { animation: none !important; }
  .bu-hc { transition: none; }
}
`;

export default {
  id: 'burraco',
  games: [{ id: 'burraco', label: 'Burraco', desc: 'In tre con lui, o tu contro lui. Più cresce, più gioca bene.', icon: ICON, start(ui) { start(ui); } }],
  install(ui) {
    st.ui = ui;
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.id = 'burraco-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openBurraco = () => start(ui);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok || !ui.me) return;
    const g = gameNow(ui);
    if (ev.type === 'burraco.invite' && !mine && r.mode === 'tre' && r.guest === me(ui) && g && g.id === r.id) {
      if (st.open) { ui.sfx.ding(); st.key = ''; render(ui); }
      return; // l'avviso nella stanza lo mostra frame()
    }
    if (ev.type === 'burraco.join' && !mine && g && g.id === r.id && g.host === me(ui)) {
      if (st.open) { ui.sfx.happy(); st.key = ''; render(ui); }
      else showPop(ui, `j${g.id}`, `<b>${seatName(ui, ev.by)}</b> è al tavolo: si gioca a burraco!`, colorOf(ui, ev.by), 'Vai!', () => openTable(ui));
      return;
    }
    if (ev.type === 'burraco.leave' && !mine) {
      if (st.open) { st.key = ''; render(ui); }
      else if (r.why === 'no' && g && g.host === me(ui)) ui.toastBy(ev.by, 'ora non può giocare a burraco: riprovate più tardi');
      return;
    }
    if (st.open) { st.key = ''; render(ui); }
  },
  frame(ui) {
    const t = nowMs();
    if (t - st.lastPoll < 900) return false;
    st.lastPoll = t;
    if (!ui.s || !ui.me || st.open || typeof document === 'undefined' || document.hidden) return false;
    // prima il mini tutorial e la festa di uno sblocco (js/ui/tutorial.js, js/ui/levels.js), poi i nostri avvisi
    if ((ui.tutorialBusy && ui.tutorialBusy()) || document.querySelector('.lv-party')) return false;
    const note = roomNote(ui);
    if (note && !st.dismissed.has(note.key) && st.popKey !== note.key && !(ui.view && ui.view.capture)) {
      const sh = $('sheet');
      if (!sh || sh.hidden) {
        if (note.key.startsWith('i')) ui.sfx.ding();
        const inv = note.invite;
        showPop(ui, note.key, note.html, note.color, note.go, inv ? async () => {
          const r = await ui.act('burraco.join', { id: inv.id }, true);
          if (r && r.ok) { ui.sfx.happy(); openTable(ui); } else ui.say((r && r.say) || 'L\'invito non c\'è più.');
        } : () => openTable(ui), note.no, inv ? () => ui.act('burraco.leave', { id: inv.id }, true) : null);
      }
    } else if (st.pop && (!note || note.key !== st.popKey) && st.popKey && !st.popKey.startsWith('j')) hidePop();
    return false;
  },
  diaryTiles(ui) {
    if (!ui.s || !ui.s.pet || !ui.me) return [];
    if (ui.lockOf && ui.lockOf('burraco')) return [];
    const p = B.playedOf(ui.s), b = B.bestOf(ui.s);
    return [{ id: 'burraco', label: 'Burraco', count: b.coppia ? `Record ${b.coppia.v}` : p.all ? `${p.all} partite` : 'Nuovo', icon: TILE_ICON, section: 'burraco',
      open: 'burraco', openLabel: 'Gioca a burraco', empty: 'Ancora nessuna partita: dal menu Gioca, Burraco.' }];
  },
  diary(ui) { return ui.s && ui.s.pet ? diaryHtml(ui) : ''; },
};

// Dal menu Gioca, dalla guida, dal Diario: se c'è una partita (o un invito) mia, ci si torna; altrimenti il foglio.
function start(ui) {
  if (!ui.s || !ui.me) return;
  if (ui.lockGate && ui.lockGate('burraco')) return; // livelli (js/ui/levels.js): ancora chiuso, si vede il lucchetto
  const sc = screenOf(ui);
  if (sc.v === 'invited' || sc.v === 'waiting' || sc.v === 'play' || (sc.v === 'end' && freshEnd(ui, sc.g))) { openTable(ui); return; }
  openLobby(ui);
}
