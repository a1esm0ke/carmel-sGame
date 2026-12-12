// Modulo "blackjack": l'interfaccia (tappa 30). Regole in js/features/blackjack.js, carte disegnate in js/ui/deck.js.
// - Menu Gioca → Blackjack: ci si siede al tavolo (blackjack.sit) e il tavolo si apre a tutto schermo.
// - Il tavolo: lui in alto fa il banco (il suo disegno, con le espressioni: contento quando vince, sportivo quando perde),
//   le sue carte con la seconda coperta; sotto la mano dell'altro (piccola) e la tua (grande); in basso fiches e pulsanti.
// - Le carte nuove scivolano dal sabot; quando gioca il banco la seconda carta si gira e le altre arrivano una alla volta,
//   poi l'esito e le fiches (finte: servono solo per giocare). Con "riduci movimento" niente scivolate: le carte compaiono e basta.
// - Due telefoni: ognuno gioca la sua mano nello stesso momento; il banco gioca quando tutti hanno finito.
// - Nella stanza: se l'altro è al tavolo e tu no, un avviso gentile ("Sam è al tavolo del blackjack").
// Batteria: niente requestAnimationFrame (animazioni CSS e qualche setTimeout); un controllo leggero ogni secondo solo con
// il tavolo aperto, per i conti alla rovescia (dare le carte senza l'altro, far giocare il banco).
import * as B from '../features/blackjack.js';
import * as D from './deck.js';

const INK = '#2b1838';
const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const st = {
  ui: null, ov: null, box: null, open: false, key: '', timer: null, sending: false, err: null,
  bet: 0, lastBet: 20, seen: new Set(), seenRound: -1,
  reveal: null, told: 0, react: null, say: null, petKey: '', confirm: false, stood: false,
  pop: null, popTimer: null, popId: null, dismissed: new Set(), lastPoll: 0,
};

// ---------- testi (il cucciolo è il banco: mai cattivo; i giocatori con parole neutre) ----------
const LINES = {
  hello: ['Ecco il mio tavolo!', 'Fate il vostro gioco!', 'Si gioca? Do io le carte!'],
  deal: ['Carte in tavola!', 'Ecco le carte!', 'Buona fortuna!'],
  bust: ['Oh no, sballato!', 'Ops, oltre il 21!', 'Troppe carte…'],
  bj: ['Blackjack! Che colpo!', 'Wow, blackjack!'],
  bankWins: ['Il banco vince!', 'Questa è mia!', 'Hehe, stavolta tocca a me!'],
  bankLoses: ['Complimenti!', 'Bella mano!', 'Ben giocato!'],
  push: ['Pari! Rifacciamo?', 'Pari e patta!'],
  dealerBust: ['Ho sballato io!', 'Uffa, troppe carte!'],
  dealerBj: ['Blackjack del banco!', 'Che fortuna, blackjack!'],
  wait: ['Prenditi il tuo tempo.', 'Pensaci bene…'],
};
const RES_LABEL = { bj: 'Blackjack!', win: 'Vinta', push: 'Pari', lose: 'Persa', bust: 'Sballato', back: 'Restituita' };

// ---------- disegni ----------
const CHIP_COLOR = { 10: '#3d7bff', 20: '#2fa36b', 50: '#e23d78', 100: '#8a5cf6' };
const chipSvg = (v) => `<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="11" fill="${CHIP_COLOR[v] || '#8a5cf6'}" stroke="${INK}" stroke-width="1.6"/><circle r="7.4" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3.2 2.6"/><circle r="4.6" fill="#fff" opacity=".9"/></svg>`;
// Una pila di fiches per una puntata (le più grandi sotto).
function stack(amount) {
  const out = [];
  let left = amount;
  for (const v of [50, 20, 10]) while (left >= v && out.length < 7) { out.push(v); left -= v; }
  return `<span class="bj-stack">${out.map((v, i) => `<i style="--k:${i}">${chipSvg(v)}</i>`).join('')}</span>`;
}
export const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true">
  <g transform="rotate(-12 14 20)"><rect x="5" y="8" width="17" height="24" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.8"/><text x="8" y="17" font-family="Fredoka,sans-serif" font-weight="700" font-size="8" fill="${INK}">A</text><path d="M13.5 19c.8 1.3 4 2.9 4 4.8 0 1.2-.9 2-2 2-.6 0-1.2-.3-1.4-.7l.7 1.9h-2.6l.7-1.9c-.3.4-.8.7-1.4.7-1.1 0-2-.8-2-2 0-1.9 3.2-3.5 4-4.8z" fill="${INK}"/></g>
  <g transform="rotate(10 25 19)"><rect x="17" y="7" width="17" height="24" rx="3" fill="#fff" stroke="${INK}" stroke-width="1.8"/><text x="20" y="16" font-family="Fredoka,sans-serif" font-weight="700" font-size="8" fill="#e2364f">K</text><path d="M25.5 26.5c-.7-.7-4.4-3-4.4-5.3 0-1.4 1-2.4 2.2-2.4.9 0 1.7.6 2.2 1.3.5-.7 1.3-1.3 2.2-1.3 1.2 0 2.2 1 2.2 2.4 0 2.3-3.7 4.6-4.4 5.3z" fill="#e2364f"/></g>
  <g transform="translate(30 31)"><circle r="6.5" fill="#2fa36b" stroke="${INK}" stroke-width="1.6"/><circle r="4" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="2.2 1.7"/></g></svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#dff3e6"/>${ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;

const cardSvg = (c) => D.face(B.rankOf(c), B.suitOf(c));

// ---------- lettura dello stato ----------
const me = (ui) => (ui.me ? ui.me.pid : null);
const tableNow = (ui) => (ui.s ? B.tableOf(ui.s) : null);
const nameOf = (ui, pid) => ui.esc(ui.player(pid).name || '?');
const colorOf = (ui, pid) => ui.player(pid).color || '#8a5cf6';
const petName = (ui) => ui.esc((ui.s && ui.s.pet && ui.s.pet.name) || 'Il cucciolo');
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}"`; };
// Quante carte del banco si vedono adesso (durante il racconto del banco, una alla volta).
function dealerShown(g) {
  if (!g || !g.dealer.length) return 0;
  if (st.reveal && st.reveal.round === g.round) return Math.min(g.dealer.length, st.reveal.n);
  return g.dealer.length;
}
const revealing = (g) => !!(g && st.reveal && st.reveal.round === g.round);
// L'esito si vede solo a racconto finito.
const showOut = (g) => !!g && !!g.out && !revealing(g) && st.told >= g.round;

// ---------- il cucciolo al banco ----------
function petExpr(ui, g) {
  const p = ui.s && ui.s.pet;
  if (!p) return 'happy';
  if (st.react && st.react.until > nowMs()) return st.react.expr;
  if (p.asleep) return 'sleep';
  if (g && revealing(g)) return 'neutral';
  return 'happy';
}
function petSvg(ui, expr) {
  const p = ui.s && ui.s.pet;
  if (!p) return '';
  let m = '';
  try { m = ui.A.petMarkup(p.species, expr, { form: p.form, age: ui.petAge, clean: 100 }); } catch (err) { console.error(err); }
  return `<svg viewBox="0 0 120 120" aria-hidden="true">${m}</svg>`;
}
function react(ui, expr, ms = 1600, say = '') {
  st.react = { expr, until: nowMs() + ms };
  if (say) st.say = { text: say, until: nowMs() + Math.max(ms, 2200) };
  drawPet(ui);
  setTimeout(() => { if (st.open) drawPet(ui); }, ms + 30);
  if (say) setTimeout(() => { if (st.open) drawPet(ui); }, Math.max(ms, 2200) + 40);
}
function speak(ui, text, ms = 2400) { st.say = { text, until: nowMs() + ms }; drawPet(ui); setTimeout(() => { if (st.open) drawPet(ui); }, ms + 40); }
function drawPet(ui) {
  const box = st.ov && st.ov.querySelector('[data-bj-pet]');
  if (!box) return;
  const g = tableNow(ui), ex = petExpr(ui, g);
  const say = st.say && st.say.until > nowMs() ? st.say.text : '';
  const key = `${ex}|${say}|${ui.s && ui.s.pet ? ui.s.pet.species : ''}`;
  if (key === st.petKey && box.childElementCount) return;
  st.petKey = key;
  box.className = `bj-pet${ex === 'love' || ex === 'happy' ? ' bj-hop' : ''}`;
  box.innerHTML = `${petSvg(ui, ex)}${say ? `<span class="bj-say">${ui.esc(say)}</span>` : ''}`;
}

// ---------- le carte ----------
// Una carta; quelle mai viste scivolano dal sabot (k = ritardo, per darle una alla volta).
function card(c, key, k = 0, cls = '') {
  const fresh = !st.seen.has(key);
  st.seen.add(key);
  return `<span class="bj-c${fresh ? ' bj-in' : ''}${cls ? ` ${cls}` : ''}" style="--d:${(k * 0.12).toFixed(2)}s">${cardSvg(c)}</span>`;
}
function valueBadge(cards, extra = '') {
  const v = B.handValue(cards);
  const txt = B.isNatural(cards) && !extra.includes('sp') ? 'BJ' : v.total > 21 ? 'Sballato' : v.soft && v.total < 21 ? `${v.total - 10}/${v.total}` : `${v.total}`;
  return `<span class="bj-val${v.total > 21 ? ' bj-bust' : ''}">${txt}</span>`;
}
function dealerHtml(ui, g) {
  if (!g || !g.dealer.length) return `<div class="bj-dcards bj-empty"><span class="bj-c bj-ghost"></span><span class="bj-c bj-ghost"></span></div>`;
  const n = dealerShown(g);
  const shown = g.dealer.slice(0, n);
  let cards = shown.map((c, i) => card(c, `d:${g.round}:${i}:${c}`, g.status === 'play' ? i * 2 + 1 : 0, i === 1 ? 'bj-flip' : '')).join('');
  if (g.status === 'play' || n < 2) cards += `<span class="bj-c bj-hole">${D.back()}</span>`;
  return `<div class="bj-dcards">${cards}</div>${shown.length ? valueBadge(shown) : ''}`;
}
function handHtml(ui, g, pid, h, i, big) {
  const active = g.status === 'play' && B.activeHand(g, pid) === i && g.hands[pid].length > 1;
  const res = showOut(g) && h.res ? `<span class="bj-res bj-r-${h.res}">${RES_LABEL[h.res]}</span>` : '';
  const cards = h.c.map((c, k) => card(c, `p:${g.round}:${pid}:${i}:${k}:${c}`, g.status === 'play' && k < 2 && !h.sp ? k * 2 : 0)).join('');
  return `<div class="bj-hand${big ? ' bj-big' : ''}${active ? ' bj-on' : ''}${h.done && g.status === 'play' ? ' bj-fin' : ''}">
    <div class="bj-cards">${cards}</div><div class="bj-hinfo">${valueBadge(h.c, h.sp ? 'sp' : '')}${stack(h.bet)}<b class="bj-amt">${h.bet}</b>${res}</div></div>`;
}

// ---------- le schermate ----------
function topBar(ui) {
  const t = ui.now(), c = B.chipsLeft(ui.s, t, me(ui));
  return `<div class="bj-top"><b>Blackjack</b><span class="bj-chips" title="Le tue fiches (finte: servono solo per giocare)">${chipSvg(20)}<b>${c}</b></span><button type="button" class="bj-x" data-bj="x" aria-label="Chiudi">×</button></div>`;
}
function playerBlock(ui, g, pid) {
  const mine = pid === me(ui);
  const hs = g.inRound.includes(pid) && g.hands[pid] ? g.hands[pid] : null;
  const nm = mine ? 'Tu' : nameOf(ui, pid);
  let body;
  if (g.status === 'bet' && g.bets[pid]) body = `<div class="bj-wait">${stack(g.bets[pid])}<b class="bj-amt">${g.bets[pid]}</b> <span>${mine ? 'la tua puntata' : 'ha puntato'}</span></div>`;
  else if (hs) body = `<div class="bj-hands${g.status === 'bet' ? ' bj-old' : ''}">${hs.map((h, i) => handHtml(ui, g, pid, h, i, mine)).join('')}</div>`;
  else body = `<div class="bj-wait"><span>${mine ? '' : g.status === 'play' ? 'aspetta la prossima mano' : 'sceglie la puntata…'}</span></div>`;
  const o = showOut(g) && g.out && g.out[pid];
  const net = o ? `<span class="bj-net ${o.net > 0 ? 'bj-up' : o.net < 0 ? 'bj-down' : ''}">${o.net > 0 ? `+${o.net}` : o.net} fiches</span>` : '';
  return `<div class="bj-seat${mine ? ' bj-mine' : ''}" style="--c:${colorOf(ui, pid)}"><div class="bj-who"><i>${ui.esc((ui.player(pid).name || '?').slice(0, 1).toUpperCase())}</i>${nm}${net}</div>${body}</div>`;
}
function controls(ui, g) {
  const s = ui.s, t = ui.now(), pid = me(ui);
  if (st.confirm) {
    return `<p class="bj-msg">Ti alzi dal tavolo? La tua mano resta così com'è.</p><div class="bj-btns"><button type="button" class="btn" data-bj="leave">Mi alzo</button><button type="button" class="btn alt" data-bj="stay">Resto</button></div>`;
  }
  if (revealing(g)) return `<p class="bj-msg">${petName(ui)} gioca la sua mano…</p>`;
  if (g.status === 'play') {
    if (!g.inRound.includes(pid)) return `<p class="bj-msg">Questa mano è già partita: ti siedi alla prossima.</p>`;
    const i = B.activeHand(g, pid);
    if (i >= 0) {
      const h = g.hands[pid][i];
      const dbl = B.canDouble(s, t, g, pid), spl = B.canSplit(s, t, g, pid);
      const which = g.hands[pid].length > 1 ? `<p class="bj-note">Mano ${i + 1} di ${g.hands[pid].length}</p>` : '';
      return `${which}<div class="bj-btns bj-play"><button type="button" class="btn" data-bj="hit" data-h="${i}" data-n="${h.c.length}">Carta</button><button type="button" class="btn alt" data-bj="stand" data-h="${i}" data-n="${h.c.length}">Stai</button>
        ${dbl ? `<button type="button" class="btn alt" data-bj="double" data-h="${i}" data-n="${h.c.length}">Raddoppia</button>` : ''}${spl ? `<button type="button" class="btn alt" data-bj="split" data-h="${i}" data-n="${h.c.length}">Dividi</button>` : ''}</div>`;
    }
    const other = g.inRound.find(p => p !== pid && !B.playerDone(g, p));
    if (other && B.canHurry(g, pid, t)) return `<p class="bj-msg"><b>${nameOf(ui, other)}</b> non gioca da un po'.</p><div class="bj-btns"><button type="button" class="btn" data-bj="hurry">Fai giocare il banco</button></div>`;
    if (other) return `<p class="bj-msg">Aspettiamo <b>${nameOf(ui, other)}</b>…</p>`;
    return '<p class="bj-msg">Tocca al banco…</p>';
  }
  // si punta (o si guarda com'è andata e si punta di nuovo)
  if (g.bets[pid]) {
    const others = g.seats.filter(p => p !== pid && !g.bets[p]);
    // senza nessuno da aspettare (l'altro si alza dopo la mia puntata) le carte si danno subito
    if (B.canDeal(g, pid, t)) return `<p class="bj-msg">${others.length ? `<b>${nameOf(ui, others[0])}</b> non ha ancora puntato.` : 'Ora al tavolo ci sei solo tu.'}</p><div class="bj-btns"><button type="button" class="btn" data-bj="deal">Dai le carte</button></div>`;
    return `<p class="bj-msg">Aspettiamo la puntata di <b>${others.length ? nameOf(ui, others[0]) : '…'}</b> <small data-bj-count>${others.length ? `(tra ${mmss(B.dealIn(g, t))} puoi cominciare)` : ''}</small></p>`;
  }
  const max = B.canBetUpTo(s, t, pid);
  if (st.bet > max) st.bet = Math.max(0, Math.floor(max / B.RULES.step) * B.RULES.step);
  const refill = B.refillDue(s, t, pid) ? `<p class="bj-note">Fiches finite? ${petName(ui)} te ne ridà ${B.RULES.chips}: si ricomincia!</p>` : '';
  const chips = B.CHIP_VALUES.map(v => `<button type="button" class="bj-chip" data-bj="chip" data-v="${v}" ${st.bet + v > max ? 'disabled' : ''} aria-label="Aggiungi ${v} fiches">${chipSvg(v)}<b>${v}</b></button>`).join('');
  return `${refill}<div class="bj-betrow">${chips}<button type="button" class="bj-pot" data-bj="clear" aria-label="Togli le fiches">${st.bet ? `${stack(st.bet)}<b>${st.bet}</b>` : '<small>la tua<br>puntata</small>'}</button></div>
    <div class="bj-btns"><button type="button" class="btn" data-bj="bet" ${st.bet >= B.RULES.minBet ? '' : 'disabled'}>${st.bet >= B.RULES.minBet ? `Punta ${st.bet}` : 'Scegli le fiches'}</button></div>`;
}
function footText() {
  return `Fiches finte, solo per giocare: se finiscono, il banco te ne ridà ${B.RULES.chips}.`;
}
function resultBanner(ui, g) {
  if (!showOut(g) || !g.out || !g.out[me(ui)] || !st.toldAt || st.toldRound !== g.round || nowMs() - st.toldAt > 5000) return '';
  const o = g.out[me(ui)];
  const bj = o.res.includes('bj');
  const title = bj ? 'Blackjack!' : o.net > 0 ? 'Hai vinto!' : o.net === 0 ? 'Pari' : o.res.every(r => r === 'bust') ? 'Sballato' : 'Vince il banco';
  return `<div class="bj-banner ${o.net > 0 ? 'bj-win' : o.net < 0 ? 'bj-lose' : ''}"><b>${title}</b><span>${o.net > 0 ? `+${o.net} fiches` : o.net < 0 ? `${o.net} fiches` : 'le fiches tornano a te'}</span></div>`;
}
// Un "no" del server (lui dorme, il tavolo si è chiuso…): una riga che va a capo sopra i pulsanti. Nel fumetto, su una riga
// sola, le frasi lunghe si tagliavano sui telefoni stretti.
const errOn = () => !!(st.err && st.err.until > nowMs());
const errLine = (ui) => (errOn() ? `<p class="bj-note bj-err">${ui.esc(st.err.text)}</p>` : '');
function showErr(ui, text) {
  st.err = { text, until: nowMs() + 3600 };
  react(ui, 'neutral', 1200);
}
function view(ui) {
  const g = tableNow(ui), pid = me(ui);
  if (!g || !g.seats.includes(pid)) {
    return `${topBar(ui)}<div class="bj-felt bj-calm"><div class="bj-dealer"><div class="bj-pet" data-bj-pet></div></div>
      <div class="bj-card-msg"><h3>${st.stood ? 'Hai lasciato il tavolo' : 'Il tavolo è libero'}</h3>${errOn() ? `<p class="bj-err2">${ui.esc(st.err.text)}</p>` : ''}<p>Siediti quando vuoi: ${petName(ui)} dà le carte.</p>
      <div class="bj-btns"><button type="button" class="btn" data-bj="sit">Mi siedo</button><button type="button" class="btn alt" data-bj="close">Chiudi</button></div></div></div>`;
  }
  const other = g.seats.find(p => p !== pid) || (g.inRound.find(p => p !== pid) || null);
  return `${topBar(ui)}<div class="bj-felt">
    <div class="bj-dealer"><div class="bj-pet" data-bj-pet></div><div class="bj-dside">${dealerHtml(ui, g)}</div><span class="bj-shoe" aria-hidden="true">${D.back()}</span></div>
    <div class="bj-arc">Il banco sta su ogni 17 · blackjack 3 a 2</div>
    ${other ? playerBlock(ui, g, other) : ''}
    ${playerBlock(ui, g, pid)}
    ${resultBanner(ui, g)}
  </div>
  <div class="bj-ctl">${errLine(ui)}${controls(ui, g)}</div>
  <p class="bj-foot">${footText()}</p>`;
}
function stateKey(ui) {
  const g = tableNow(ui), t = ui.now(), pid = me(ui);
  if (!g) return `none:${st.stood}:${errOn() ? 1 : 0}`;
  return [g.id, g.status, g.mv, g.seats.join(','), Object.keys(g.bets).join(','), st.bet, dealerShown(g), st.told, st.confirm ? 1 : 0,
    B.canDeal(g, pid, t) ? 1 : 0, B.canHurry(g, pid, t) ? 1 : 0, B.chipsLeft(ui.s, t, pid), st.sending ? 1 : 0, resultBanner(ui, g) ? 1 : 0,
    errOn() ? 1 : 0].join(':');
}
// La memoria della schermata (mani già raccontate, carte già viste) vale per un tavolo: i numeri delle mani ripartono da 1
// a ogni tavolo nuovo. Prima un tavolo nuovo nella stessa sessione saltava il racconto del banco e il cartello dell'esito.
export function adoptTable(g) {
  if (!g || st.tableId === g.id) return false;
  st.tableId = g.id;
  st.told = 0; st.toldRound = -1; st.toldAt = 0; st.reveal = null;
  st.seen = new Set(); st.seenRound = -1;
  return true;
}
export const memory = () => st; // per i test
function render(ui) {
  if (!st.open || !st.box) return;
  const g = tableNow(ui);
  adoptTable(g);
  checkReveal(ui, g);
  if (g && st.seenRound !== g.round) { st.seen = new Set([...st.seen].filter(k => k.includes(`:${g.round}:`))); st.seenRound = g.round; }
  const key = stateKey(ui);
  if (key !== st.key) {
    st.key = key;
    st.petKey = '';
    st.box.innerHTML = view(ui);
  } else {
    const c = st.box.querySelector('[data-bj-count]');
    if (c && g) c.textContent = `(tra ${mmss(B.dealIn(g, ui.now()))} puoi cominciare)`;
  }
  drawPet(ui);
}

// ---------- il banco gioca: il racconto, una carta alla volta ----------
function checkReveal(ui, g) {
  if (!g || g.status === 'play' || !g.out || st.told >= g.round || revealing(g)) return;
  // finita da tanto (tavolo appena aperto): niente racconto
  if (ui.now() - g.lastAt > 20e3) { st.told = g.round; return; }
  st.reveal = { round: g.round, n: 1 };
  const step = reduced() ? 260 : 650;
  const next = () => {
    if (!st.open || !st.reveal || st.reveal.round !== g.round) return;
    const cur = tableNow(ui);
    const total = cur && cur.round === g.round ? cur.dealer.length : 0;
    if (st.reveal.n < total) {
      st.reveal.n += 1;
      ui.sfx.pop();
      if (st.reveal.n >= 2 && cur) {
        const v = B.handValue(cur.dealer.slice(0, st.reveal.n)).total;
        if (st.reveal.n === 2 && cur.dealerBj) speak(ui, pick(LINES.dealerBj), 1800);
        else if (v > 21) react(ui, 'sad', 1300, pick(LINES.dealerBust));
      }
      st.key = ''; render(ui);
      setTimeout(next, step);
      return;
    }
    st.reveal = null;
    st.told = g.round; st.toldAt = nowMs(); st.toldRound = g.round;
    st.key = ''; render(ui);
    tell(ui, cur);
    setTimeout(() => { if (st.open) { st.key = ''; render(ui); } }, 5200); // il cartello dell'esito sparisce
  };
  setTimeout(next, reduced() ? 200 : 450);
}
function tell(ui, g) {
  if (!g || !g.out) return;
  const mine = g.out[me(ui)];
  const outs = Object.values(g.out);
  const bank = outs.length && outs.every(o => o.net < 0);
  const players = outs.length && outs.every(o => o.net > 0);
  if (mine && mine.res.includes('bj')) { ui.sfx.love(); react(ui, 'love', 1600, pick(LINES.bj)); }
  else if (bank) { ui.sfx.no(); react(ui, 'happy', 1600, pick(LINES.bankWins)); }
  else if (players) { ui.sfx.happy(); react(ui, 'love', 1600, pick(LINES.bankLoses)); }
  else if (mine && mine.net === 0) { ui.sfx.tap(); react(ui, 'happy', 1300, pick(LINES.push)); }
  else if (mine && mine.net > 0) { ui.sfx.happy(); react(ui, 'love', 1500, pick(LINES.bankLoses)); }
  else { ui.sfx.tap(); react(ui, 'happy', 1300, pick(LINES.bankWins)); }
}

// ---------- azioni ----------
async function send(ui, type, args) {
  if (st.sending) return null;
  st.sending = true; st.key = ''; render(ui);
  const r = await ui.act(type, args, true);
  st.sending = false;
  if (!r || !r.ok) {
    if (r && (r.closed || r.stood)) st.stood = true;
    showErr(ui, (r && r.say) || 'Adesso non si può: riprova tra poco.');
    ui.sfx.no();
  }
  st.key = ''; render(ui);
  return r;
}
async function onButton(ui, b) {
  const a = b.dataset.bj, g = tableNow(ui);
  if (a !== 'chip') ui.sfx.tap();
  if (a === 'x' || a === 'close') {
    const playing = g && g.status === 'play' && g.inRound.includes(me(ui)) && !B.playerDone(g, me(ui));
    if (a === 'x' && playing) { st.confirm = true; st.key = ''; render(ui); return; }
    await standUp(ui);
    close(ui);
    return;
  }
  if (a === 'stay') { st.confirm = false; st.key = ''; render(ui); return; }
  if (a === 'leave') { st.confirm = false; await standUp(ui); close(ui); return; }
  if (a === 'sit') {
    const r = await send(ui, 'blackjack.sit', {});
    if (r && r.ok) { st.stood = false; speak(ui, pick(LINES.hello)); }
    return;
  }
  if (!g) return;
  if (a === 'chip') {
    const v = +b.dataset.v, max = B.canBetUpTo(ui.s, ui.now(), me(ui));
    if (st.bet + v <= max) { st.bet += v; ui.sfx.pop(); }
    st.key = ''; render(ui);
    return;
  }
  if (a === 'clear') { if (st.bet) { st.bet = 0; ui.sfx.tap(); st.key = ''; render(ui); } return; }
  if (a === 'bet') {
    if (st.bet < B.RULES.minBet) return;
    const amount = st.bet;
    const r = await send(ui, 'blackjack.bet', { id: g.id, amount });
    if (r && r.ok) {
      st.lastBet = amount;
      if (r.refill) speak(ui, r.say || `Ecco altre ${B.RULES.chips} fiches!`);
      else if (r.dealt) speak(ui, pick(LINES.deal), 1800);
      dealtFx(ui, r);
    }
    return;
  }
  if (a === 'deal') { const r = await send(ui, 'blackjack.deal', { id: g.id }); if (r && r.ok) { speak(ui, pick(LINES.deal), 1800); dealtFx(ui, r); } return; }
  if (a === 'hurry') { await send(ui, 'blackjack.hurry', { id: g.id }); return; }
  if (['hit', 'stand', 'double', 'split'].includes(a)) {
    const r = await send(ui, `blackjack.${a}`, { id: g.id, h: +b.dataset.h, n: +b.dataset.n });
    if (r && r.ok) {
      if (a !== 'stand') ui.sfx.pop();
      if (r.bust) react(ui, 'neutral', 1300, pick(LINES.bust));
    }
  }
}
// Le carte appena date: un piccolo suono per carta; un blackjack servito si festeggia subito.
function dealtFx(ui, r) {
  if (!r || !r.dealt) return;
  const g = tableNow(ui);
  if (!g) return;
  [0, 1, 2].forEach(i => setTimeout(() => { if (st.open) ui.sfx.pop(); }, 120 + i * 140));
  const h = g.hands[me(ui)];
  if (h && h[0] && B.isNatural(h[0].c) && g.status === 'play') setTimeout(() => { if (st.open) react(ui, 'love', 1500, pick(LINES.bj)); }, 500);
}
async function standUp(ui) {
  const g = tableNow(ui);
  if (g && g.seats.includes(me(ui))) await ui.act('blackjack.leave', { id: g.id }, true);
}

// ---------- aprire e chiudere ----------
function ensureOverlay(ui) {
  if (st.ov) return;
  const ov = document.createElement('div');
  ov.className = 'bj-ov';
  ov.hidden = true;
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', 'Blackjack');
  ov.innerHTML = '<div class="bj-box"></div>';
  document.body.appendChild(ov);
  st.ov = ov;
  st.box = ov.firstChild;
  ov.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-bj]');
    if (!b || b.disabled) return;
    onButton(ui, b);
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && st.open) { st.key = ''; render(ui); } });
}
function openTable(ui) {
  if (typeof document === 'undefined') return;
  ensureOverlay(ui);
  hidePop();
  if (ui.closeSheet) ui.closeSheet();
  st.open = true; st.key = ''; st.confirm = false;
  const g = tableNow(ui);
  adoptTable(g);
  if (g && g.out) st.told = Math.max(st.told, ui.now() - g.lastAt > 20e3 ? g.round : st.told);
  if (!st.bet) st.bet = Math.min(st.lastBet, B.canBetUpTo(ui.s, ui.now(), me(ui)));
  st.ov.hidden = false;
  render(ui);
  clearInterval(st.timer);
  st.timer = setInterval(() => { if (st.open && !document.hidden) render(ui); }, 1000);
}
function close(ui) {
  st.open = false; st.confirm = false; st.reveal = null; st.sending = false;
  if (st.ov) st.ov.hidden = true;
  clearInterval(st.timer); st.timer = null;
  if (ui && ui.wake) ui.wake(300);
}
async function start(ui) {
  if (!ui.s || !ui.me) return;
  if (ui.lockGate && ui.lockGate('blackjack')) return; // livelli (js/ui/levels.js): ancora chiuso, si vede il lucchetto
  const g = tableNow(ui);
  if (!g || !g.seats.includes(me(ui))) {
    const r = await ui.act('blackjack.sit', {}, true);
    if (!r || !r.ok) { ui.say((r && r.say) || 'Adesso il tavolo non si apre: riprova tra poco.'); return; }
    st.stood = false;
    openTable(ui);
    // il nome senza escape: lo fa drawPet (con nameOf diventava "&amp;" per chi ha una & o un apostrofo nel nome)
    const other = (tableNow(ui) || { seats: [] }).seats.find(p => p !== me(ui));
    speak(ui, r.joined && other ? `Ciao! Ti siedi con ${ui.player(other).name || '?'}.` : pick(LINES.hello));
    return;
  }
  openTable(ui);
}

// ---------- l'avviso nella stanza: l'altro è al tavolo ----------
function hidePop() {
  clearTimeout(st.popTimer);
  if (st.pop) { st.pop.remove(); st.pop = null; }
  st.popId = null;
}
function showPop(ui, g, other) {
  const stage = $('stage');
  if (!stage) return;
  hidePop();
  const el = document.createElement('div');
  el.className = 'bj-pop';
  el.setAttribute('role', 'status');
  el.style.setProperty('--c', colorOf(ui, other));
  el.innerHTML = `<span class="bj-pa">${ICON}</span><span class="bj-pt">${nameOf(ui, other)} è al tavolo del blackjack: ti siedi anche tu?</span>
    <span class="bj-pb"><button type="button" class="btn" data-pop="go">Mi siedo</button><button type="button" class="btn alt" data-pop="no">Non ora</button></span>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pop]');
    if (!b) return;
    ui.sfx.tap();
    st.dismissed.add(g.id);
    hidePop();
    if (b.dataset.pop === 'go') start(ui);
  });
  stage.appendChild(el);
  st.pop = el; st.popId = g.id;
  st.popTimer = setTimeout(hidePop, 45000);
}

// ---------- il Diario ----------
function diaryHtml(ui) {
  const s = ui.s, sts = B.statsOf(s);
  const rows = Object.keys(s.players || {}).map(pid => {
    const wins = sts.wins[pid] || 0, bj = sts.bj[pid] || 0;
    return `<div class="gd-row"><div><b style="color:${colorOf(ui, pid)}">${nameOf(ui, pid)}</b><small>Mani vinte: ${wins} · blackjack: ${bj}</small></div></div>`;
  }).join('');
  return `<div class="gd-list">${rows}</div><p class="muted">Mani giocate al tavolo di ${petName(ui)}: ${sts.rounds}. Il banco ha battuto tutti ${sts.bank} ${sts.bank === 1 ? 'volta' : 'volte'}.</p>`;
}

// ---------- CSS ----------
const CSS = `
.bj-ov { position: fixed; inset: 0; z-index: 50; background: radial-gradient(ellipse at 50% 25%, #3c9b72 0%, #287d60 46%, #164b42 100%); color: #fff;
  display: flex; justify-content: center; animation: bjIn .22s ease-out; -webkit-user-select: none; user-select: none; }
.bj-ov::before { content: ''; position: absolute; inset: 0; pointer-events: none; opacity: .14; background: radial-gradient(circle, #fff 0 .7px, transparent 1px) 0 0 / 8px 8px; }
.bj-ov[hidden] { display: none; }
@keyframes bjIn { from { opacity: 0; transform: scale(.98); } }
.bj-box { width: 100%; max-width: 500px; height: 100%; display: flex; flex-direction: column; gap: 6px;
  padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px calc(env(safe-area-inset-bottom, 0px) + 10px); box-sizing: border-box; }
.bj-top { display: flex; align-items: center; gap: 10px; min-height: 44px; }
.bj-top > b { font: 600 22px/1.1 Fredoka, Nunito, sans-serif; flex: 1; }
.bj-chips { display: inline-flex; align-items: center; gap: 6px; background: linear-gradient(160deg, rgba(4,42,38,.68), rgba(15,77,64,.55)); border: 1px solid rgba(255,244,206,.3); border-radius: 99px; padding: 4px 12px 4px 5px; font: 700 18px Fredoka, Nunito, sans-serif; box-shadow: inset 0 1px rgba(255,255,255,.13), 0 3px 0 rgba(7,46,41,.3); }
.bj-chips svg { width: 24px; height: 24px; }
.bj-x { width: 42px; height: 42px; border: 0; border-radius: 50%; background: rgba(255,255,255,.92); font-size: 24px; line-height: 1; color: #6b5674; flex: none; }
.bj-felt { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; border-radius: 26px; padding: 8px 8px 10px;
  background: radial-gradient(circle at 48% 12%, rgba(252,255,234,.18), transparent 54%),
    repeating-linear-gradient(45deg, rgba(255,255,255,.04) 0 1px, transparent 1px 5px),
    radial-gradient(circle at 50% 55%, #388c70, #176653 78%, #115145);
  border: 1px solid rgba(255,240,201,.55); box-shadow: inset 0 0 0 3px rgba(255,255,255,.12), inset 0 0 0 7px rgba(12,75,60,.55), inset 0 10px 30px rgba(0,0,0,.13), 0 5px 0 rgba(16,54,46,.45); overflow: hidden; }
.bj-felt::before { content: ''; position: absolute; inset: 12px; border: 1px dashed rgba(255,226,160,.28); border-radius: 18px; pointer-events: none; }
.bj-felt.bj-calm { justify-content: center; align-items: center; }
/* min-height: sopra il cucciolo c'è posto per un fumetto di due righe ("Ecco altre 100 fiches…"): il tappeto taglia quello che esce */
.bj-dealer { position: relative; display: flex; align-items: flex-end; gap: 6px; min-height: 124px; padding-right: 40px; }
.bj-pet { position: relative; width: 96px; height: 96px; flex: none; }
.bj-pet svg { width: 100%; height: 100%; display: block; overflow: visible; }
.bj-pet.bj-hop svg { animation: bjHop .5s ease-out; }
@keyframes bjHop { 40% { transform: translateY(-10px); } }
.bj-say { position: absolute; left: 64%; bottom: 84%; width: max-content; max-width: min(230px, 58vw); background: #fff; color: ${INK}; border-radius: 14px; padding: 5px 11px;
  font: 800 14px/1.25 Nunito, sans-serif; box-shadow: 0 3px 0 rgba(43,24,56,.16); animation: bjSay .25s ease-out; z-index: 3; }
.bj-calm .bj-say { left: 50%; bottom: 100%; translate: -50% 0; text-align: center; }
.bj-note.bj-err { color: #ffd6de; }
.bj-err2 { color: #b3123a; font-weight: 800; }
@keyframes bjSay { from { transform: scale(.6); opacity: 0; } }
.bj-dside { display: flex; align-items: center; gap: 8px; min-width: 0; padding-bottom: 6px; flex-wrap: wrap; }
.bj-dside .bj-c { width: 50px; margin-left: -28px; }
.bj-dside .bj-c:first-child { margin-left: 0; }
.bj-dcards, .bj-cards { display: flex; align-items: flex-start; }
.bj-c { display: block; width: 54px; flex: none; margin-left: -26px; filter: drop-shadow(0 2px 0 rgba(255,255,255,.12)) drop-shadow(0 4px 2px rgba(0,0,0,.22)); }
.bj-c:first-child { margin-left: 0; }
.bj-c svg { width: 100%; height: auto; display: block; }
.bj-ghost { height: 76px; border: 2px dashed rgba(255,255,255,.35); border-radius: 8px; box-sizing: border-box; margin-left: 6px; filter: none; }
.bj-in { animation: bjDeal .42s cubic-bezier(.2,.9,.3,1) both; animation-delay: var(--d, 0s); }
@keyframes bjDeal { from { transform: translate(140px, -90px) rotate(18deg); opacity: 0; } 60% { opacity: 1; } }
.bj-flip.bj-in { animation: bjFlip .45s ease-out both; }
@keyframes bjFlip { 0% { transform: scaleX(0); } 100% { transform: scaleX(1); } }
.bj-shoe { position: absolute; right: 2px; top: 0; width: 32px; transform: rotate(8deg); opacity: .9; filter: drop-shadow(3px 3px 0 rgba(0,0,0,.25)); }
.bj-shoe svg { width: 100%; height: auto; display: block; }
.bj-val { display: inline-block; background: #fff; color: ${INK}; border-radius: 99px; padding: 3px 10px; font: 700 17px Fredoka, Nunito, sans-serif; box-shadow: 0 3px 0 rgba(0,0,0,.18); white-space: nowrap; }
.bj-val.bj-bust { background: #ffd6de; color: #b3123a; }
.bj-arc { text-align: center; font: 800 11.5px Nunito, sans-serif; letter-spacing: .06em; text-transform: uppercase; color: rgba(255,255,255,.72);
  border-top: 2px solid rgba(255,255,255,.22); border-radius: 50% 50% 0 0 / 14px 14px 0 0; padding-top: 6px; }
.bj-seat { display: flex; flex-direction: column; gap: 5px; }
.bj-seat.bj-mine { margin-top: auto; }
.bj-seat:not(.bj-mine) { opacity: .95; }
.bj-who { display: flex; align-items: center; gap: 6px; font-weight: 800; font-size: 14px; }
.bj-who > i { width: 24px; height: 24px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; font-style: normal; font-size: 12px; border: 2px solid #fff; }
.bj-net { margin-left: auto; background: rgba(0,0,0,.25); border-radius: 99px; padding: 2px 10px; font-size: 13px; }
.bj-net.bj-up { background: #ffc23d; color: ${INK}; }
.bj-net i { font-style: normal; display: inline-flex; align-items: center; gap: 2px; }
.bj-hands { display: flex; gap: 14px; flex-wrap: wrap; }
.bj-hands.bj-old { opacity: .55; }
.bj-hand { display: flex; align-items: center; gap: 8px; padding: 4px; border-radius: 16px; transition: background .2s; }
.bj-hand.bj-on { background: rgba(255,248,213,.14); box-shadow: inset 0 0 0 2px #ffe2a1, 0 3px 0 rgba(10,55,47,.3); }
.bj-hand.bj-fin { opacity: .82; }
.bj-seat:not(.bj-mine) .bj-c { width: 38px; margin-left: -20px; }
.bj-seat:not(.bj-mine) .bj-c:first-child { margin-left: 0; }
.bj-hand.bj-big .bj-c { width: 74px; margin-left: -38px; }
.bj-hand.bj-big .bj-c:first-child { margin-left: 0; }
.bj-hands:has(.bj-hand + .bj-hand) .bj-hand.bj-big .bj-c { width: 52px; margin-left: -28px; }
.bj-hands:has(.bj-hand + .bj-hand) .bj-hand.bj-big .bj-c:first-child { margin-left: 0; }
.bj-hinfo { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.bj-stack { position: relative; display: inline-block; width: 26px; height: 32px; }
.bj-stack i { position: absolute; left: 0; bottom: calc(var(--k) * 3.5px); width: 26px; height: 26px; }
.bj-stack svg { width: 100%; height: 100%; display: block; }
.bj-amt { font: 700 15px Fredoka, Nunito, sans-serif; }
.bj-hinfo .bj-stack { display: none; }
.bj-hand.bj-big .bj-hinfo .bj-stack { display: inline-block; }
.bj-res { border-radius: 99px; padding: 2px 9px; font: 800 12.5px Nunito, sans-serif; background: rgba(0,0,0,.28); animation: bjPop .35s cubic-bezier(.3,1.5,.5,1); }
.bj-res.bj-r-win, .bj-res.bj-r-bj { background: #ffc23d; color: ${INK}; }
.bj-res.bj-r-push, .bj-res.bj-r-back { background: #fff; color: ${INK}; }
@keyframes bjPop { from { transform: scale(.4); opacity: 0; } }
.bj-wait { display: flex; align-items: center; gap: 8px; min-height: 40px; color: rgba(255,255,255,.85); font-weight: 700; font-size: 14px; }
.bj-banner { position: absolute; left: 50%; top: 47%; transform: translate(-50%, -50%); background: #fff; color: ${INK}; border-radius: 22px; padding: 10px 18px 12px;
  text-align: center; box-shadow: 0 8px 0 rgba(0,0,0,.2); animation: bjBanner .45s cubic-bezier(.3,1.4,.5,1); pointer-events: none; z-index: 4; min-width: 190px; }
.bj-banner b { display: block; font: 600 26px/1.1 Fredoka, Nunito, sans-serif; }
.bj-banner.bj-win b { color: #e2364f; }
.bj-banner span { font-weight: 800; font-size: 14.5px; color: #6b5674; }
@keyframes bjBanner { from { transform: translate(-50%, -50%) scale(.5); opacity: 0; } }
.bj-ctl { display: flex; flex-direction: column; gap: 8px; min-height: 104px; justify-content: center; }
.bj-msg { margin: 0; text-align: center; font-weight: 700; font-size: 15.5px; line-height: 1.3; }
.bj-msg small { display: block; font-weight: 700; opacity: .8; font-size: 13px; }
.bj-note { margin: 0; text-align: center; font-weight: 800; font-size: 13.5px; color: #fff3c4; }
.bj-btns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; }
.bj-btns .btn { min-height: 48px; padding: 0 18px; font-size: 16px; }
.bj-btns.bj-play .btn { flex: 1 1 0; min-width: 0; padding: 0 8px; }
.bj-ctl .btn.alt { background: #fff; }
.bj-ctl .btn:disabled { opacity: .5; }
.bj-betrow { display: flex; align-items: center; justify-content: center; gap: 10px; }
.bj-chip { position: relative; width: 56px; height: 56px; border: 0; padding: 0; background: none; border-radius: 50%; touch-action: manipulation; }
.bj-chip svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 1px 0 rgba(255,255,255,.25)) drop-shadow(0 4px 2px rgba(0,0,0,.28)); }
.bj-chip b { position: absolute; inset: 0; display: grid; place-items: center; font: 700 14px Fredoka, Nunito, sans-serif; color: ${INK}; }
.bj-chip:active:not(:disabled) { transform: scale(.92); }
.bj-chip:disabled { opacity: .35; }
.bj-pot { width: 76px; height: 64px; border: 2px dashed rgba(255,255,255,.55); border-radius: 18px; background: rgba(0,0,0,.14); color: #fff; display: flex; align-items: center; justify-content: center; gap: 6px; padding: 0 6px; }
.bj-pot small { font: 800 11px/1.15 Nunito, sans-serif; opacity: .85; }
.bj-pot b { font: 700 18px Fredoka, Nunito, sans-serif; }
.bj-foot { margin: 0; text-align: center; font-size: 12.5px; font-weight: 700; color: rgba(255,255,255,.8); display: flex; align-items: center; justify-content: center; gap: 5px; }
.bj-card-msg { background: linear-gradient(150deg, #fffdf6, #ffefe1); color: ${INK}; border: 1px solid #e8d0bc; border-radius: 24px; padding: 16px; text-align: center; box-shadow: 0 6px 0 rgba(0,0,0,.18); max-width: 320px; }
.bj-card-msg h3 { margin: 0 0 6px; font: 600 22px/1.15 Fredoka, Nunito, sans-serif; }
.bj-card-msg p { margin: 0 0 10px; }
.bj-calm .bj-dealer { justify-content: center; }
.bj-calm .bj-pet { width: 130px; height: 130px; }
.bj-pop { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 6; background: #fff; color: ${INK}; border-radius: 20px; padding: 10px 12px; display: grid;
  grid-template-columns: 40px 1fr; align-items: center; gap: 4px 10px; box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 3px solid var(--c); animation: bjPopIn .4s cubic-bezier(.3,1.4,.5,1); }
@keyframes bjPopIn { from { transform: translateY(-16px) scale(.96); opacity: 0; } }
.bj-pa svg { width: 40px; height: 40px; display: block; }
.bj-pt { font-size: 15px; line-height: 1.3; font-weight: 700; }
.bj-pb { grid-column: 2; display: flex; gap: 8px; }
.bj-pb .btn { min-height: 40px; padding: 0 16px; font-size: 15px; }
@media (max-height: 700px) {
  .bj-pet { width: 78px; height: 78px; } .bj-dealer { min-height: 108px; }
  .bj-c { width: 46px; margin-left: -22px; } .bj-hand.bj-big .bj-c { width: 56px; margin-left: -28px; }
  .bj-chip { width: 50px; height: 50px; } .bj-ctl { min-height: 92px; }
}
@media (prefers-reduced-motion: reduce) {
  .bj-in, .bj-flip.bj-in, .bj-pet.bj-hop svg, .bj-banner, .bj-res, .bj-pop, .bj-ov { animation: none !important; }
}
`;

export default {
  id: 'blackjack',
  games: [{ id: 'blackjack', label: 'Blackjack', desc: 'Lui fa il banco: carta o stai, con fiches finte. Da soli o in due.', icon: ICON, start(ui) { start(ui); } }],
  install(ui) {
    st.ui = ui;
    if (typeof document === 'undefined') return;
    const style = document.createElement('style');
    style.id = 'blackjack-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openBlackjack = () => start(ui);
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok || !ui.me) return;
    if (st.open) {
      if (!mine && ev.type === 'blackjack.sit' && !r.again) speak(ui, `Ciao ${ui.player(ev.by).name}! Siediti pure.`);
      if (!mine && ev.type === 'blackjack.leave') speak(ui, `${ui.player(ev.by).name} ha lasciato il tavolo.`, 2000);
      if (!mine && r.dealt) dealtFx(ui, r);
      st.key = ''; render(ui);
    }
  },
  frame(ui) {
    const t = nowMs();
    if (t - st.lastPoll < 900) return false;
    st.lastPoll = t;
    if (!ui.s || !ui.me || st.open || typeof document === 'undefined' || document.hidden) return false;
    // prima il mini tutorial e la festa di uno sblocco (js/ui/tutorial.js, js/ui/levels.js), poi il nostro avviso
    if ((ui.tutorialBusy && ui.tutorialBusy()) || document.querySelector('.lv-party')) return false;
    const g = tableNow(ui), pid = me(ui);
    const other = g && !g.seats.includes(pid) ? g.seats.find(p => p !== pid) : null;
    if (other && !st.dismissed.has(g.id) && st.popId !== g.id && !(ui.view && (ui.view.capture || ui.view.busy))) {
      const sh = $('sheet');
      if (!sh || sh.hidden) showPop(ui, g, other);
    } else if (st.pop && (!other || !g || g.id !== st.popId)) hidePop();
    return false;
  },
  diaryTiles(ui) {
    if (!ui.s || !ui.s.pet || !ui.me) return [];
    if (ui.lockOf && ui.lockOf('blackjack')) return [];
    const sts = B.statsOf(ui.s);
    return [{ id: 'blackjack', label: 'Blackjack', count: sts.rounds ? `${sts.rounds} mani` : 'Nuovo', icon: TILE_ICON, section: 'blackjack',
      open: 'blackjack', openLabel: 'Al tavolo', empty: 'Ancora nessuna mano: dal menu Gioca, Blackjack.' }];
  },
  diary(ui) { return ui.s && ui.s.pet ? diaryHtml(ui) : ''; },
};
