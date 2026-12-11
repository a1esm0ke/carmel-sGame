// I fornelli a passi: un minigioco di cucina fatto di gesti col dito (rompere le uova, versare fino alla riga,
// mescolare in tondo, tagliare sulle linee, stendere, formare, infornare al momento giusto, salare, inzuppare).
// Ogni passo dà un voto da 0 a 100; il voto finale è la media e lo decide il telefono di chi cucina
// (il server lo usa solo per porzioni e bonus, vedi js/features/cook.js).
//   play(ui, { title, steps: [ {type, ...} ] }) → Promise<{ score, grades } | null>   (null = lasciato stare)
// Scena: viewBox 0 0 320 300, piano di lavoro da y=210.

const INK = '#2b1838';
const W = 320, H = 300, TOP = 210;

const CSS = `
#sheet[data-kind="chef"] .sheet-card, #sheet[data-kind="chef"] #sheetBody { overscroll-behavior: contain; }
#sheet[data-kind="chef"] .panel { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.cf-time { height: 6px; margin: -2px 14px 8px; border-radius: 3px; background: #f3e9f5; overflow: hidden; }
.cf-time i { display: block; height: 100%; width: 100%; background: #7fd16a; border-radius: 3px; transform-origin: left center; will-change: transform; }
.cf-time.late i { background: #f0a43a; }
.cf-hand { pointer-events: none; transition: opacity .25s; }
.cf-hand.off { opacity: 0; }
@keyframes cfGlow { from { opacity: .55; } to { opacity: 1; } }
.cf-glow { animation: cfGlow .35s ease-in-out infinite alternate; }
@media (prefers-reduced-motion: reduce) { .cf-steam path, .cf-glow { animation: none; } .cf-pop { animation-duration: .01s; animation-fill-mode: none; } }
.cf-top { display: flex; align-items: center; gap: 8px; margin: 0 0 6px; }
.cf-top h2 { margin: 0 !important; flex: 1; font-size: 22px; }
.cf-top .btn { min-height: 36px; padding: 0 12px; font-size: 13px; }
.cf-step { display: flex; align-items: baseline; gap: 8px; margin: 0 0 6px; }
.cf-step b { font: 600 19px/1.15 Fredoka, Nunito, sans-serif; }
.cf-step small { color: #8a7896; font-weight: 800; }
.cf-hint { margin: 0 0 8px; font-weight: 700; color: #6b5674; min-height: 2.6em; line-height: 1.3; }
.cf-svg { display: block; width: 100%; height: auto; border-radius: 22px; touch-action: none; user-select: none; -webkit-user-select: none; background: #fff7ef; }
.cf-dots { display: flex; justify-content: center; gap: 6px; margin: 10px 0 2px; }
.cf-dots i { width: 10px; height: 10px; border-radius: 50%; background: #eadfee; transition: transform .2s, background .2s; }
.cf-dots i.on { background: #ff8fa8; transform: scale(1.25); }
.cf-dots i.ok { background: #7fd16a; }
@keyframes cfPop { 0% { transform: scale(.4); opacity: 0; } 30% { transform: scale(1.15); opacity: 1; } 75% { transform: scale(1); opacity: 1; } 100% { transform: scale(1) translateY(-14px); opacity: 0; } }
.cf-pop { animation: cfPop 1.1s ease-out forwards; transform-box: fill-box; transform-origin: center; }
@keyframes cfSteam { 0% { transform: translateY(6px); opacity: 0; } 30% { opacity: .8; } 100% { transform: translateY(-22px); opacity: 0; } }
.cf-steam path { animation: cfSteam 1.6s ease-out infinite; }
.cf-steam path:nth-child(2) { animation-delay: .5s; }
.cf-steam path:nth-child(3) { animation-delay: 1s; }
`;

// ---------- disegni ----------
function kitchenBg() {
  let tiles = '';
  for (let y = 0; y < TOP; y += 26) for (let x = (y / 26) % 2 ? -13 : 0; x < W; x += 26) tiles += `<rect x="${x + 1}" y="${y + 1}" width="24" height="24" rx="3" fill="#fff" opacity=".55"/>`;
  return `<rect width="${W}" height="${TOP}" fill="#ffe9ee"/>${tiles}
    <rect y="${TOP - 6}" width="${W}" height="10" fill="#e0b48a"/>
    <rect y="${TOP + 2}" width="${W}" height="${H - TOP}" fill="#f2c79a"/>
    <path d="M0 ${TOP + 30} H${W} M0 ${TOP + 62} H${W}" stroke="#e8b886" stroke-width="2"/>
    <g opacity=".9"><path d="M262 18 v40" stroke="#c9b3d6" stroke-width="2"/><circle cx="262" cy="64" r="9" fill="none" stroke="#c9b3d6" stroke-width="3"/>
    <path d="M286 18 v34" stroke="#c9b3d6" stroke-width="2"/><path d="M280 52 h12 l-2 18 h-8z" fill="#c9b3d6"/></g>`;
}
const BOWL = (cx, cy, r, fill, inside = '') => `<g transform="translate(${cx} ${cy})">
  <ellipse cx="0" cy="${r * .62}" rx="${r * .9}" ry="${r * .16}" fill="#000" opacity=".1"/>
  <path d="M${-r} 0 Q${-r} ${r * .7} 0 ${r * .7} Q${r} ${r * .7} ${r} 0Z" fill="#8fc3ff"/>
  <path d="M${-r * .78} ${r * .18} Q${-r * .7} ${r * .52} ${-r * .3} ${r * .6}" stroke="#fff" stroke-width="4" opacity=".45" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="0" rx="${r}" ry="${r * .26}" fill="#6aa7f0"/>
  <ellipse cx="0" cy="1" rx="${r * .9}" ry="${r * .2}" fill="${fill || '#d9ecff'}"/>${inside}</g>`;
const POT = (cx, cy, r, fill, inside = '') => `<g transform="translate(${cx} ${cy})">
  <path d="M${-r - 14} 6 h14 M${r} 6 h14" stroke="#5b6bd0" stroke-width="7" stroke-linecap="round"/>
  <path d="M${-r} 0 V${r * .62} a12 12 0 0 0 12 12 H${r - 12} a12 12 0 0 0 12 -12 V0Z" fill="#7b8cf0"/>
  <ellipse cx="0" cy="0" rx="${r}" ry="${r * .24}" fill="#5b6bd0"/><ellipse cx="0" cy="1" rx="${r * .9}" ry="${r * .19}" fill="${fill || '#cfe3f7'}"/>${inside}</g>`;
const BOARD = (cx, cy, w, h) => `<g transform="translate(${cx} ${cy})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="14" fill="#e8b277" stroke="#c98a4a" stroke-width="3"/><circle cx="${w / 2 - 14}" cy="0" r="5" fill="#c98a4a"/></g>`;
const SPOON = (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-3" y="-62" width="6" height="56" rx="3" fill="#c98a4a"/><ellipse cx="0" cy="0" rx="9" ry="12" fill="#e8b277" stroke="#c98a4a" stroke-width="2"/></g>`;
const KNIFE = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-5" y="-62" width="10" height="26" rx="4" fill="${INK}"/><path d="M-6 -38 H6 V8 Q0 18 -6 8Z" fill="#dfe6f0" stroke="#9aa6b8" stroke-width="1.5"/></g>`;
const PIN = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-74" y="-7" width="20" height="14" rx="6" fill="#c98a4a"/><rect x="54" y="-7" width="20" height="14" rx="6" fill="#c98a4a"/><rect x="-56" y="-12" width="112" height="24" rx="12" fill="#f0c48e" stroke="#c98a4a" stroke-width="2"/></g>`;

// Cosa si taglia: forma lunga sul tagliere (x da x0 a x1, centro y).
function produce(kind, x0, x1, y, cuts) {
  const col = { mela: ['#ff5a5a', '#fff6dc'], fragole: ['#ff3d5a', '#ffd0d8'], verdure: ['#ff9a3d', '#ffd8a8'], zucchina: ['#5fb84a', '#e8f6c8'] }[kind] || ['#ff9a3d', '#ffd8a8'];
  const xs = [x0, ...cuts.slice().sort((a, b) => a - b), x1];
  let out = '';
  for (let i = 0; i < xs.length - 1; i++) {
    const a = xs[i] + i * 6, b = xs[i + 1] + i * 6 - (i < xs.length - 2 ? 0 : 0);
    const w = xs[i + 1] - xs[i];
    const r = Math.min(18, w / 2);
    if (kind === 'verdure') out += `<rect x="${a}" y="${y - 13 + i * .5}" width="${w}" height="26" rx="${i === 0 || i === xs.length - 2 ? 12 : 3}" fill="${col[0]}"/>${i ? `<rect x="${a}" y="${y - 13}" width="3" height="26" fill="${col[1]}"/>` : ''}`;
    else out += `<rect x="${a}" y="${y - 20}" width="${w}" height="40" rx="${i === 0 || i === xs.length - 2 ? 18 : 4}" fill="${col[0]}"/>${i ? `<rect x="${a}" y="${y - 20}" width="4" height="40" fill="${col[1]}"/>` : ''}`;
    if (!i && kind === 'verdure') out += `<path d="M${a - 2} ${y} q-14 -10 -20 -4 q8 2 20 4z M${a - 2} ${y} q-14 8 -18 2 q8 -2 18 -2z" fill="#5fb84a"/>`;
    if (!i && kind === 'mela') out += `<path d="M${a + 6} ${y - 18} q-6 -8 -2 -12" stroke="#8a5a3c" stroke-width="3" fill="none"/>`;
    if (!i && kind === 'fragole') out += `<path d="M${a - 4} ${y} l8 -8 l-2 8 l2 8z" fill="#5fb84a"/>`;
  }
  return out;
}

function mixColor(stops, k) {
  const h = (c) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const n = stops.length - 1, i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i;
  const a = h(stops[i]), b = h(stops[i + 1]);
  return '#' + a.map((v, j) => Math.round(v + (b[j] - v) * f).toString(16).padStart(2, '0')).join('');
}
// La barra con la fascia verde e la lancetta; hot = la lancetta è nel verde adesso (fascia accesa e "Ora!").
const gauge = (x, y, w, val, lo, hi, label, hot = false, t = 0) => `<g transform="translate(${x} ${y})">
  <rect x="0" y="0" width="${w}" height="20" rx="10" fill="#fff" stroke="${INK}" stroke-width="2"/>
  <rect x="${w * lo}" y="${hot ? -2 : 2}" width="${w * (hi - lo)}" height="${hot ? 24 : 16}" rx="${hot ? 4 : 0}" fill="${hot ? '#4fc24a' : '#7fd16a'}"/>
  <rect x="${(Math.max(0, Math.min(w, w * val)) - 3).toFixed(1)}" y="-6" width="6" height="32" rx="3" fill="${INK}"/>
  ${hot ? `<g opacity="${(0.65 + 0.35 * Math.sin(t * 12)).toFixed(2)}"><text x="${w * (lo + hi) / 2}" y="-10" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="15" fill="#2fa36b">Ora!</text></g>` : ''}
  ${label ? `<text x="${w / 2}" y="42" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="12" fill="#6b5674">${label}</text>` : ''}</g>`;

// ---------- i passi ----------
// Ogni passo: { title, hint, limit (s), hand, base(), draw(), down(p), move(p), up(p), tick(dt), done, score }.
// base() è la parte ferma del disegno (ridisegnata solo quando cambia), draw() quella che si muove.
// hand mostra il gesto con un dito finché non si tocca: { kind: 'tap' | 'hold' | 'circle' | 'down' | 'side', x, y, ... }.
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const timeScore = (secs, good, bad) => Math.round(100 - 60 * clamp01((secs - good) / (bad - good)));
// Precisione generosa: pieno entro `free`, poi cala fino a zero dopo altri `span`.
const near = (d, free, span) => clamp01(1 - Math.max(0, d - free) / span);
const LABEL = (x, y, text, size = 15, fill = '#6b5674') => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="600" font-size="${size}" fill="${fill}">${text}</text>`;
// "Ora!" accanto alla fascia verde quando è il momento: lampeggia con il tempo del passo, senza animazioni CSS
// (draw() ricrea i nodi, un'animazione CSS ripartirebbe a ogni fotogramma).
const nowTag = (x, y, t) => `<g opacity="${(0.65 + 0.35 * Math.sin(t * 12)).toFixed(2)}">${LABEL(x, y, 'Ora!', 16, '#2fa36b')}</g>`;

const STEPS = {
  // Rompere le uova: l'uovo va avanti e indietro, si tocca quando è sopra la ciotola.
  crack(o, ctx) {
    const n = o.n || 1;
    const st = { title: n > 1 ? 'Rompi le uova' : 'Rompi l\'uovo', hint: n > 1 ? `Tocca quando l'uovo passa sopra la ciotola (${n} uova).` : 'Tocca quando l\'uovo passa sopra la ciotola.', limit: 14, t: 0, got: [], lastAt: -1, done: false, hand: { kind: 'tap', x: 160, y: 126 } };
    st.x = () => 160 + Math.sin(st.t * 1.9) * 105;
    st.down = () => {
      if (st.done || st.t - st.lastAt < 0.25) return;
      st.lastAt = st.t;
      const x = st.x(), acc = near(Math.abs(x - 160), 14, 80);
      st.got.push({ x, acc });
      ctx.sfx('crack');
      ctx.pop(x, 110, acc, n > 1 && st.got.length < n);
      if (st.got.length >= n) st.finish();
    };
    st.finish = () => { st.done = true; st.score = Math.round(100 * (st.got.reduce((a, g) => a + g.acc, 0) / n)); };
    st.tick = (dt) => { st.t += dt; };
    st.base = () => {
      const yolks = st.got.map((g, i) => `<g transform="translate(${-30 + i * 34 + (g.acc < .5 ? (g.x > 160 ? 30 : -30) : 0)} 0)"><ellipse rx="18" ry="5" fill="#fffbe8"/><circle r="7" cy="-1" fill="#ffc23d"/></g>`).join('');
      const shells = st.got.map((g) => g.acc < .4 ? `<path d="M${g.x - 10} ${TOP - 4} q10 -12 20 0z" fill="#fff4dc" stroke="#e0c9a0"/>` : '').join('');
      return `<rect x="140" y="70" width="40" height="54" rx="20" fill="#7fd16a" opacity=".16"/>${BOWL(160, 170, 70, '#d9ecff', yolks)}${shells}
        <path d="M160 64 v8" stroke="#7fd16a" stroke-width="3" stroke-linecap="round"/>${n > 1 ? LABEL(160, 284, `${st.got.length} / ${n}`) : ''}`;
    };
    st.draw = () => {
      if (st.done) return '';
      const x = st.x(), ok = Math.abs(x - 160) < 18;
      return `<g transform="translate(${x.toFixed(1)} 96)"><ellipse rx="15" ry="19" fill="#fff4dc" stroke="${ok ? '#2fa36b' : '#e0c9a0'}" stroke-width="${ok ? 3 : 2}"/><path d="M-6 -8 q3 -4 6 -2" stroke="#fff" stroke-width="3" fill="none" opacity=".7"/></g>`;
    };
    return st;
  },

  // Versare fino alla riga (farina, latte, zucchero), o frullare / inzuppare: si tiene premuto e si lascia al momento giusto.
  pour(o, ctx) {
    const kind = o.kind || 'latte';
    const words = {
      farina: ['Versa la farina', 'Tieni premuto per versare. Lascia quando arriva nella fascia verde.'],
      zucchero: ['Lo zucchero', 'Tieni premuto per versare. Lascia nella fascia verde: né troppo né poco.'],
      latte: ['Versa il latte', 'Tieni premuto per versare. Lascia quando arriva nella fascia verde.'],
      frulla: ['Frulla!', 'Tieni premuto per frullare. Lascia quando la lancetta è nel verde.'],
      inzuppa: ['Inzuppa il biscotto', 'Tieni premuto per inzuppare. Lascia nel verde, prima che si sbricioli!'],
    }[kind];
    const speed = { farina: .38, zucchero: .42, latte: .4, frulla: .34, inzuppa: .44 }[kind];
    const lo = .6, hi = .8;
    const st = { title: words[0], hint: words[1], limit: 12, level: 0, holding: false, done: false, t: 0, nextTone: 0, hand: { kind: 'hold', x: 160, y: 150 } };
    st.down = () => { if (!st.done) { st.holding = true; st.nextTone = 0; ctx.sfx(kind === 'frulla' ? 'whirr' : 'pour'); } };
    // Un tocco breve non chiude il passo: si può versare a più riprese finché non si è versato un po'.
    st.up = () => { if (st.holding && !st.done) { st.holding = false; if (st.level >= .3) st.finish(); } };
    st.finish = () => {
      st.done = true; st.holding = false;
      const d = st.level < lo ? lo - st.level : st.level > hi ? st.level - hi : 0;
      st.score = st.level >= 1 ? 15 : Math.round(100 * near(d, .02, .3));
      ctx.pop(160, 80, st.score / 100);
    };
    st.tick = (dt) => {
      st.t += dt;
      if (st.holding && !st.done) {
        st.level = Math.min(1.05, st.level + speed * dt);
        // un suono che sale con il livello: si "sente" riempire
        if (st.t >= st.nextTone) { st.nextTone = st.t + (kind === 'frulla' ? .09 : .16); ctx.sfx(kind === 'frulla' ? 'whirr' : 'fill', st.level); }
        if (st.level >= 1.05) st.finish();
      }
    };
    const hot = () => st.holding && st.level >= lo && st.level <= hi;
    st.draw = () => {
      const L = Math.min(1, st.level);
      if (kind === 'frulla') {
        const c = mixColor(['#fff4f4', o.color || '#ff8fb0'], L);
        const wob = st.holding ? Math.sin(st.t * 60) * 2 : 0;
        return `<g transform="translate(${160 + wob} 0)"><rect x="-40" y="${TOP - 14}" width="80" height="22" rx="8" fill="#9aa6b8"/><rect x="-14" y="${TOP - 8}" width="28" height="8" rx="3" fill="#fff" opacity=".6"/>
          <path d="M-38 60 h76 l-8 136 h-60z" fill="#e8f4ff" stroke="#9aa6b8" stroke-width="3" opacity=".9"/>
          <path d="M-35 ${190 - 120 * L} h70 l${-6 * (1 - L)} ${120 * L} h-58z" fill="${c}" opacity=".95"/>
          ${st.holding ? `<g stroke="#fff" stroke-width="3" opacity=".8">${[0, 1, 2].map(i => `<path d="M${-24 + i * 20} ${170 - i * 14} q8 -6 16 0"/>`).join('')}</g>` : ''}
          <rect x="-30" y="48" width="60" height="14" rx="6" fill="#9aa6b8"/></g>${gauge(40, 236, 240, st.level, lo, hi, 'liscio', hot(), st.t)}`;
      }
      if (kind === 'inzuppa') {
        const dip = st.holding ? 40 : 0, soggy = L;
        const broken = st.level >= 1;
        return `<g transform="translate(160 0)"><path d="M-46 110 h92 v80 a16 16 0 0 1 -16 16 h-60 a16 16 0 0 1 -16 -16z" fill="#8fd0ff"/><path d="M46 122 a18 18 0 0 1 0 40" stroke="#8fd0ff" stroke-width="10" fill="none"/>
          <ellipse cx="0" cy="112" rx="44" ry="9" fill="#fff"/>
          <g transform="translate(0 ${70 + dip})"><g transform="rotate(-8)"><circle r="26" fill="${mixColor(['#e8a965', '#b77a3c'], soggy)}"/><g fill="#6b3f22"><circle cx="-9" cy="-6" r="3"/><circle cx="8" cy="4" r="3"/><circle cx="-2" cy="12" r="2.6"/></g>${broken ? '<path d="M-26 4 L0 -6 L26 8" stroke="#8fd0ff" stroke-width="6"/>' : ''}</g></g></g>${gauge(40, 236, 240, st.level, lo, hi, 'morbido al punto giusto', hot(), st.t)}`;
      }
      const col = { farina: '#fffdf6', zucchero: '#ffffff', latte: '#ffffff' }[kind];
      const tilt = st.holding ? -55 : -10;
      const stream = st.holding ? `<path d="M138 70 q4 50 8 ${190 - 120 * L - 70}" stroke="${col}" stroke-width="${kind === 'latte' ? 7 : 9}" fill="none" opacity=".95" stroke-linecap="round"/>` : '';
      const jug = kind === 'latte'
        ? `<g transform="translate(110 60) rotate(${tilt})"><path d="M-18 -30 h36 v52 a6 6 0 0 1 -6 6 h-24 a6 6 0 0 1 -6 -6z" fill="#fff" stroke="#c9d7ea" stroke-width="3"/><rect x="-18" y="-6" width="36" height="16" fill="#8fd0ff"/><path d="M-18 -30 l-8 -6" stroke="#c9d7ea" stroke-width="4"/></g>`
        : `<g transform="translate(110 60) rotate(${tilt})"><path d="M-20 -32 h40 l4 58 h-48z" fill="${kind === 'farina' ? '#f2e6d0' : '#e4f2ff'}" stroke="#c9b08a" stroke-width="2.5"/><text x="0" y="6" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="11" fill="#8a6a4a">${kind === 'farina' ? 'FARINA' : 'ZUCCHERO'}</text></g>`;
      const h = hot();
      return `<g><path d="M120 76 h80 l-6 124 h-68z" fill="#eef6ff" stroke="#9aa6b8" stroke-width="3" opacity=".95"/>
        <path d="M${123 + 3 * (1 - L)} ${198 - 120 * L} h${74 - 6 * (1 - L)} l${-3 * L} ${120 * L} h-68z" fill="${col}" stroke="#e6ddd0" stroke-width="1"/>
        <rect x="120" y="${198 - 120 * hi}" width="80" height="${120 * (hi - lo)}" fill="#7fd16a" opacity="${h ? .28 : .12}"/>
        <rect x="200" y="${198 - 120 * hi}" width="${h ? 18 : 14}" height="${120 * (hi - lo)}" fill="#7fd16a" rx="3"/>
        ${[.25, .5, .75, 1].map(k => `<path d="M200 ${198 - 120 * k} h-8" stroke="#9aa6b8" stroke-width="2"/>`).join('')}
        ${st.level >= 1 ? `<path d="M120 78 q-10 10 -4 30 M200 78 q10 10 4 30" stroke="${col}" stroke-width="8" fill="none" stroke-linecap="round"/>` : ''}
        ${h ? nowTag(248, 198 - 120 * (lo + hi) / 2 + 5, st.t) : ''}
        ${stream}${jug}</g>`;
    };
    return st;
  },

  // Mescolare in tondo con il dito: tre giri (anche avanti e indietro vale).
  stir(o, ctx) {
    const turns = o.turns || 3, cx = 160, cy = 140, R = 60;
    const full = turns * 2 * Math.PI;
    const st = { title: o.title || 'Mescola', hint: 'Gira il dito in tondo sulla ciotola, senza staccarlo.', limit: 15, ang: 0, last: null, t: 0, started: null, done: false, p: null, nextSwish: .5, hand: { kind: 'circle', x: cx, y: cy, r: 46 } };
    const angOf = (p) => Math.atan2(p.y - cy, p.x - cx);
    st.down = (p) => { st.last = Math.hypot(p.x - cx, p.y - cy) < 10 ? null : angOf(p); st.p = p; if (st.started === null) st.started = st.t; };
    st.move = (p) => {
      if (st.done) return;
      st.p = p;
      if (Math.hypot(p.x - cx, p.y - cy) < 10) return; // troppo al centro: l'angolo non vuol dire niente
      const a = angOf(p);
      if (st.last === null) { st.last = a; return; }
      let d = a - st.last;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      st.last = a;
      const before = Math.floor(st.ang / (2 * Math.PI));
      st.ang += Math.min(Math.abs(d), 1.2);
      if (st.ang >= st.nextSwish) { st.nextSwish = st.ang + .7; ctx.sfx('swish'); }
      if (Math.floor(st.ang / (2 * Math.PI)) > before && st.ang < full) ctx.sfx('turn');
      if (st.ang >= full) st.finish();
    };
    st.up = () => { st.last = null; };
    st.finish = () => {
      st.done = true;
      const secs = st.t - (st.started ?? 0);
      const prog = clamp01(st.ang / full);
      st.score = prog < 1 ? Math.round(45 * prog) : timeScore(secs, 5, 12);
      ctx.pop(160, 70, st.score / 100);
    };
    st.tick = (dt) => { st.t += dt; };
    st.draw = () => {
      const k = clamp01(st.ang / full);
      const stops = o.colors || ['#fff4dc', '#ffd27a'];
      const c = mixColor(stops, k);
      const swirl = `<g transform="rotate(${((st.ang * 57.3) % 360).toFixed(1)})" opacity="${(.5 - k * .3).toFixed(2)}"><path d="M-40 0 a40 10 0 0 1 80 0" stroke="#fff" stroke-width="3" fill="none"/><circle cx="20" cy="-3" r="4" fill="${stops[0]}"/><circle cx="-24" cy="3" r="3" fill="${stops[stops.length - 1]}"/></g>`;
      const vessel = o.pot ? POT(cx, cy, 84, c, `<g transform="scale(1 .22)">${swirl}</g>`) : BOWL(cx, cy, 84, c, `<g transform="scale(1 .22)">${swirl}</g>`);
      const sp = st.p && !st.done ? SPOON(st.p.x.toFixed(1), Math.min(st.p.y, cy + 30).toFixed(1), ((st.p.x - cx) * .3).toFixed(1)) : SPOON(cx + 30, cy + 2, 20);
      const len = 2 * Math.PI * R;
      const ring = `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#ff8fa8" stroke-width="2" stroke-dasharray="4 6" opacity=".5"/>
        <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#7fd16a" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(len * k).toFixed(1)} ${len.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})" opacity=".85"/>`;
      return `${vessel}${ring}${sp}${LABEL(cx, 280, `${Math.min(turns, Math.floor(st.ang / (2 * Math.PI)))} / ${turns} giri`)}`;
    };
    return st;
  },

  // Tagliare sulle linee tratteggiate: un colpo di dito dall'alto in basso (va bene anche un tocco sulla linea).
  chop(o, ctx) {
    const n = o.n || 4, x0 = 60, x1 = 260, y = 160;
    const guides = Array.from({ length: n }, (_, i) => x0 + (x1 - x0) * (i + 1) / (n + 1));
    const st = { title: o.title || 'Taglia a pezzetti', hint: 'Fai scorrere il dito dall\'alto in basso su ogni linea rossa.', limit: 16, cuts: [], used: [], drag: null, knife: null, done: false, accs: [] };
    Object.defineProperty(st, 'hand', { get() { const g = guides.findIndex((_, i) => !st.used.includes(i)); return g < 0 ? null : { kind: 'down', x: guides[g], y: y - 46, y1: y + 30 }; } });
    st.down = (p) => { st.drag = { x: p.x, y: p.y, minY: p.y, maxY: p.y, sx: p.x, n: 1 }; st.knife = p; };
    st.move = (p) => {
      st.knife = p;
      if (!st.drag) return;
      const d = st.drag;
      d.minY = Math.min(d.minY, p.y); d.maxY = Math.max(d.maxY, p.y); d.sx += p.x; d.n++;
    };
    st.up = () => {
      const d = st.drag; st.drag = null; st.knife = null;
      if (!d || st.done) return;
      const swipe = d.maxY - d.minY >= 30;
      const x = swipe ? d.sx / d.n : d.x;
      // il colpo deve passare sul cibo (o il tocco cadere sul tagliere)
      const onFood = swipe ? d.minY < y + 44 && d.maxY > y - 44 : Math.abs(d.y - y) < 56;
      if (!onFood || x < x0 - 16 || x > x1 + 16) { ctx.sfx('miss'); return; }
      let best = -1, bd = 1e9;
      guides.forEach((g, i) => { if (!st.used.includes(i) && Math.abs(g - x) < bd) { bd = Math.abs(g - x); best = i; } });
      if (best < 0) return;
      st.used.push(best);
      const acc = near(bd, 5, 22);
      st.accs.push(acc);
      st.cuts.push((x + guides[best]) / 2); // il taglio si avvicina alla linea: preciso ma non finto
      ctx.sfx('chop');
      ctx.pop(x, y - 60, acc, true);
      if (st.used.length >= n) st.finish();
    };
    st.finish = () => {
      st.done = true;
      st.score = Math.round(100 * st.accs.reduce((a, b) => a + b, 0) / n);
    };
    st.base = () => {
      const g = guides.map((gx, i) => st.used.includes(i) ? '' : `<path d="M${gx} ${y - 44} V${y + 44}" stroke="#ff4d7a" stroke-width="3" stroke-dasharray="5 5"/>`).join('');
      return `${BOARD(160, y + 4, 270, 110)}${produce(o.what || 'verdure', x0, x1, y, st.cuts)}${g}${LABEL(160, 284, `${st.used.length} / ${n}`)}`;
    };
    st.draw = () => (st.knife && !st.done ? KNIFE(st.knife.x.toFixed(1), st.knife.y.toFixed(1)) : KNIFE(286, 140));
    return st;
  },

  // Stendere l'impasto: avanti e indietro col mattarello.
  roll(o, ctx) {
    const strokes = o.n || 6;
    const st = { title: 'Stendi l\'impasto', hint: 'Fai scorrere il dito a destra e a sinistra sull\'impasto.', limit: 14, n: 0, t: 0, started: null, from: null, dir: 0, px: 160, done: false, hand: { kind: 'side', x: 100, x1: 220, y: 172 } };
    st.down = (p) => { st.from = p.x; st.px = p.x; if (st.started === null) st.started = st.t; };
    st.move = (p) => {
      st.px = p.x;
      if (st.from === null || st.done) return;
      const dx = p.x - st.from;
      const dir = Math.sign(dx);
      // si conta da dove ci si è girati: il punto più lontano nella direzione di adesso
      if (dir && dir !== st.dir && Math.abs(dx) > 70) {
        st.n++; st.dir = dir; st.from = p.x; ctx.sfx('roll');
        if (st.n >= strokes) st.finish();
      } else if (dir && dir === st.dir) st.from = p.x;
    };
    st.up = () => { st.from = null; };
    st.finish = () => { st.done = true; st.score = st.n >= strokes ? timeScore(st.t - (st.started ?? 0), 5, 12) : Math.round(45 * st.n / strokes); ctx.pop(160, 80, st.score / 100); };
    st.tick = (dt) => { st.t += dt; };
    st.draw = () => {
      const k = clamp01(st.n / strokes);
      const w = 70 + 160 * k, h = 70 - 30 * k;
      return `${BOARD(160, 170, 290, 120)}<ellipse cx="160" cy="170" rx="${w / 2}" ry="${h / 2}" fill="#f6dcaa" stroke="#e0bd84" stroke-width="2"/>${PIN(Math.max(90, Math.min(230, st.px)).toFixed(1), 170 - h / 2 - 2)}${LABEL(160, 280, `${Math.min(st.n, strokes)} / ${strokes}`)}`;
    };
    return st;
  },

  // Formare i biscotti con lo stampino: toccare i cerchietti.
  cutter(o, ctx) {
    const spots = [[100, 150], [160, 140], [220, 150], [130, 196], [190, 196]].slice(0, o.n || 4);
    const st = { title: 'Forma i biscotti', hint: 'Tocca ogni cerchietto tratteggiato con lo stampino.', limit: 12, got: [], done: false };
    Object.defineProperty(st, 'hand', { get() { const i = spots.findIndex((_, k) => !st.got.some(g => g.i === k)); return i < 0 ? null : { kind: 'tap', x: spots[i][0], y: spots[i][1] }; } });
    st.down = (p) => {
      if (st.done) return;
      let best = -1, bd = 1e9;
      spots.forEach(([x, y], i) => { const d = Math.hypot(p.x - x, p.y - y); if (!st.got.some(g => g.i === i) && d < bd) { bd = d; best = i; } });
      if (best < 0 || bd > 60) { ctx.sfx('miss'); return; }
      const acc = near(bd, 8, 30);
      // il biscotto si "aggancia" a metà strada verso il cerchietto: sembra preciso anche se il dito non lo è
      const [sx, sy] = spots[best];
      st.got.push({ i: best, x: (p.x + sx) / 2, y: (p.y + sy) / 2, acc });
      ctx.sfx('pop');
      if (st.got.length >= spots.length) st.finish();
    };
    st.finish = () => { st.done = true; st.score = Math.round(100 * st.got.reduce((a, g) => a + g.acc, 0) / spots.length); ctx.pop(160, 80, st.score / 100); };
    st.base = () => {
      const dough = `<rect x="56" y="112" width="208" height="118" rx="30" fill="#f6dcaa" stroke="#e0bd84" stroke-width="2"/>`;
      const marks = spots.map(([x, y], i) => st.got.some(g => g.i === i) ? '' : `<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#c98a4a" stroke-width="2.5" stroke-dasharray="4 4"/>`).join('');
      const cookies = st.got.map(g => `<g transform="translate(${g.x.toFixed(1)} ${g.y.toFixed(1)})"><circle r="20" fill="#f0c48e" stroke="#c98a4a" stroke-width="2"/><path d="M0 -8 l2.4 5 5.6 .6 -4 3.8 1 5.6 -5 -2.6 -5 2.6 1 -5.6 -4 -3.8 5.6 -.6z" fill="#e0a865"/></g>`).join('');
      return `${BOARD(160, 172, 290, 140)}${dough}${marks}${cookies}${LABEL(160, 284, `${st.got.length} / ${spots.length}`)}`;
    };
    st.draw = () => '';
    return st;
  },

  // Il momento giusto: forno o fuoco. La lancetta va su e giù, si tocca nel verde.
  heat(o, ctx) {
    const oven = o.oven;
    const lo = .6, hi = .78;
    const st = { title: oven ? 'Inforna' : 'Fai sobbollire', hint: oven ? 'Tocca quando la lancetta è nel verde: dorato, non bruciato!' : 'Tocca quando la lancetta è nel verde: bolle piano, senza attaccare.', limit: 14, t: 0, v: 0, done: false, hand: { kind: 'tap', x: 160, y: 150 } };
    st.tick = (dt) => { st.t += dt; if (!st.done) st.v = (1 - Math.cos(st.t * 1.6)) / 2; };
    st.down = () => {
      if (st.done) return;
      st.done = true;
      const d = st.v < lo ? lo - st.v : st.v > hi ? st.v - hi : 0;
      st.score = Math.round(100 * near(d, .02, .3));
      ctx.sfx('ding');
      ctx.pop(160, 60, st.score / 100);
    };
    const inZone = () => !st.done && st.v >= lo && st.v <= hi;
    // il vapore sta nella parte ferma, così la sua animazione CSS non riparte a ogni fotogramma
    st.base = () => (oven ? '' : `<g class="cf-steam" stroke="#c7b9cf" stroke-width="3" fill="none" stroke-linecap="round" opacity=".8"><path d="M130 96 q-6 -10 0 -20"/><path d="M160 92 q-6 -10 0 -20"/><path d="M190 96 q-6 -10 0 -20"/></g>`);
    st.draw = () => {
      const k = st.done ? st.v : Math.min(st.v, .55);
      const brown = mixColor(['#f6dcaa', '#e8a965', '#7a4a2a'], clamp01(k * 1.1));
      if (oven) {
        const items = (o.items || 'cookies') === 'cookies'
          ? [[118, 150], [160, 146], [202, 150]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16" fill="${brown}"/>`).join('')
          : `<ellipse cx="160" cy="150" rx="56" ry="14" fill="${brown}"/>`;
        return `<rect x="60" y="40" width="200" height="166" rx="18" fill="#ffffff" stroke="#c9b3d6" stroke-width="4"/>
          <rect x="80" y="88" width="160" height="96" rx="12" fill="${st.done ? '#3a2a40' : '#5a2e1e'}"/><rect x="84" y="92" width="152" height="88" rx="10" fill="#ffb35a" opacity="${(.35 + st.v * .4).toFixed(2)}"/>
          <path d="M92 164 H228" stroke="#9aa6b8" stroke-width="3"/>${items}
          <circle cx="96" cy="64" r="9" fill="#ff8fa8"/><circle cx="124" cy="64" r="9" fill="#c9b3d6"/><rect x="150" y="56" width="90" height="16" rx="8" fill="#eadfee"/>
          ${gauge(40, 236, 240, st.v, lo, hi, 'dorato', inZone(), st.t)}`;
      }
      const bubbles = Array.from({ length: Math.round(st.v * 8) }, (_, i) => `<circle cx="${110 + (i * 37) % 100}" cy="${120 - (i % 3) * 3}" r="${3 + (i % 2) * 2}" fill="#fff" opacity=".7"/>`).join('');
      return `${POT(160, 120, 86, o.color || '#ffae3d', '')}${bubbles}
        <g transform="translate(160 214)"><path d="M-30 0 q6 -${(12 + st.v * 20).toFixed(1)} 12 -4 q4 -${(14 + st.v * 22).toFixed(1)} 18 -2 q8 -${(10 + st.v * 18).toFixed(1)} 12 6 q6 -8 12 0z" fill="#ffc23d"/></g>${gauge(40, 236, 240, st.v, lo, hi, 'a fuoco lento', inZone(), st.t)}`;
    };
    return st;
  },

  // Sale o zucchero a velo: un tot di tocchi; arrivati al numero giusto il passo finisce da solo.
  shake(o, ctx) {
    const target = o.n || 6;
    const st = { title: o.sugar ? 'Una spolverata di zucchero' : 'Un pizzico di sale', hint: `Tocca ${target} volte per scuotere il barattolo.`, limit: 8, n: 0, t: 0, done: false, idle: 1, grains: [], hand: { kind: 'tap', x: 166, y: 76 } };
    st.down = () => {
      if (st.done) return;
      st.n++; st.idle = 0;
      ctx.sfx('shake', st.n / target);
      for (let i = 0; i < 5; i++) st.grains.push({ x: 150 + Math.random() * 30, y: 96, vy: 60 + Math.random() * 60 });
      if (st.n >= target) st.finish();
    };
    st.tick = (dt) => {
      st.t += dt; st.idle += dt;
      for (const g of st.grains) g.y += g.vy * dt;
      if (st.grains.length && st.grains[0].y >= 190) st.grains = st.grains.filter(g => g.y < 190);
    };
    st.finish = () => {
      st.done = true;
      st.score = Math.round(100 * clamp01(st.n / target));
      ctx.pop(160, 60, st.score / 100);
    };
    st.base = () => `${o.pot ? POT(160, 200, 86, o.color || '#ffae3d') : BOWL(160, 200, 86, o.color || '#ffd0d8')}${LABEL(160, 284, `${st.n} / ${target}`)}`;
    st.draw = () => {
      const tilt = st.idle < .15 && st.n ? -30 : -10;
      const grains = st.grains.map(g => `<circle cx="${g.x.toFixed(1)}" cy="${g.y.toFixed(1)}" r="1.8" fill="#fff" stroke="#d9cbe2" stroke-width=".6"/>`).join('');
      return `<g transform="translate(166 70) rotate(${tilt})"><rect x="-14" y="-26" width="28" height="44" rx="8" fill="#fff" stroke="#c9b3d6" stroke-width="3"/><rect x="-14" y="-34" width="28" height="12" rx="5" fill="#c9b3d6"/><g fill="#9a8aa6"><circle cx="-5" cy="-28" r="1.6"/><circle cx="0" cy="-28" r="1.6"/><circle cx="5" cy="-28" r="1.6"/></g></g>${grains}`;
    };
    return st;
  },
};

// Il dito che mostra il gesto (SMIL: gira anche se il ciclo di disegno rallenta).
const FINGER = `<g transform="rotate(-20)"><path d="M-9 50 V9 A9 9 0 0 1 9 9 V50" fill="#fff" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-4.5 10 a4.5 4.5 0 0 1 9 0 v4 h-9z" fill="#ffd7e0"/></g>`;
function handMarkup(h, still) {
  if (!h) return '';
  const ripple = (dur) => still ? '' : `<circle r="6" fill="none" stroke="#ff8fa8" stroke-width="3"><animate attributeName="r" values="6;24" dur="${dur}s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="${dur}s" repeatCount="indefinite"/></circle>`;
  const press = (dur, vals) => still ? '' : `<animateTransform attributeName="transform" type="scale" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>`;
  if (h.kind === 'tap') return `<g transform="translate(${h.x} ${h.y})">${ripple(1)}<g>${press(1, '1;.86;1;1')}${FINGER}</g></g>`;
  if (h.kind === 'hold') return `<g transform="translate(${h.x} ${h.y})">${ripple(1.6)}<g>${press(1.6, '1;.86;.86;.86;1')}${FINGER}</g></g>`;
  if (h.kind === 'circle') {
    const r = h.r;
    return `<g transform="translate(${h.x} ${h.y})"><circle r="${r}" fill="none" stroke="#ff8fa8" stroke-width="2.5" stroke-dasharray="3 7" opacity=".8"/>
      <g transform="translate(${r} 0)">${still ? '' : `<animateMotion dur="1.8s" repeatCount="indefinite" path="M0 0 A${r} ${r} 0 1 1 ${-2 * r} 0 A${r} ${r} 0 1 1 0 0"/>`}${FINGER}</g></g>`;
  }
  if (h.kind === 'down') return `<g transform="translate(${h.x} ${h.y})"><path d="M0 0 V${h.y1 - h.y}" stroke="#ff8fa8" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    <g>${still ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;0 ${h.y1 - h.y};0 ${h.y1 - h.y}" keyTimes="0;.6;1" dur="1.2s" repeatCount="indefinite"/>`}${FINGER}</g></g>`;
  if (h.kind === 'side') return `<g transform="translate(${h.x} ${h.y})"><path d="M0 0 H${h.x1 - h.x}" stroke="#ff8fa8" stroke-width="3" stroke-linecap="round" opacity=".6"/>
    <g>${still ? '' : `<animateTransform attributeName="transform" type="translate" values="0 0;${h.x1 - h.x} 0;0 0" dur="1.4s" repeatCount="indefinite"/>`}${FINGER}</g></g>`;
  return '';
}

// ---------- il motore ----------
const GRADES = [[90, 'Perfetto!', '#2fa36b'], [70, 'Bene!', '#3d7bff'], [40, 'Così così', '#f08a24'], [0, 'Ops!', '#e23d78']];
export const gradeOf = (v) => GRADES.find(([min]) => v >= min);

let installed = false;
function install() {
  if (installed) return;
  installed = true;
  const el = document.createElement('style');
  el.textContent = CSS;
  document.head.appendChild(el);
}

export function play(ui, plan) {
  install();
  return new Promise((resolve) => {
    const steps = plan.steps;
    const grades = [];
    let i = -1, cur = null, raf = 0, last = 0, ended = false, nextAt = 0, stepT = 0;
    let baseKey = '', liveKey = '', petKey = '', handKey = '', timeK = -1;
    let handOff = false, lastTouch = 0, activeId = null, inv = null;
    const pet = ui.s && ui.s.pet ? ui.s.pet.species : null;
    const petAge = ui.petAge, petForm = ui.s && ui.s.pet ? ui.s.pet.form : undefined;
    let petExpr = 'happy', petUntil = 0;
    const still = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const sound = (k, v = 0) => {
      if (k === 'crack') { ui.beep(220, 0.05, 'square', 0.04); ui.beep(1400, 0.03, 'sawtooth', 0.02, 0.03); }
      else if (k === 'chop') ui.beep(160, 0.07, 'square', 0.05);
      else if (k === 'swish') ui.beep(500 + Math.random() * 300, 0.06, 'sine', 0.015);
      else if (k === 'turn') { ui.beep(880, 0.06, 'sine', 0.035); ui.beep(1175, 0.08, 'sine', 0.03, 0.06); }
      else if (k === 'roll') ui.beep(180, 0.12, 'triangle', 0.03);
      else if (k === 'pour') ui.beep(700, 0.12, 'sine', 0.015);
      else if (k === 'fill') ui.beep(380 + 700 * Math.min(1, v), 0.07, 'sine', 0.014);
      else if (k === 'whirr') ui.beep(120 + Math.random() * 60, 0.08, 'sawtooth', 0.012);
      else if (k === 'shake') ui.beep(900 + 500 * Math.min(1, v), 0.04, 'triangle', 0.03);
      else if (k === 'miss') ui.beep(260, 0.06, 'triangle', 0.025);
      else if (k === 'ding') ui.sfx.ding();
      else ui.sfx.pop();
    };
    const fx = [];
    const ctx = {
      sfx: sound,
      pop(x, y, acc, small) {
        const g = gradeOf(Math.round(acc * 100));
        fx.push({ x, y, text: g[1], color: g[2], until: performance.now() + 1000, small });
        petExpr = acc >= .7 ? 'love' : acc >= .4 ? 'happy' : 'sad';
        petUntil = performance.now() + 1400;
        try { if (navigator.vibrate) navigator.vibrate(acc >= .7 ? 12 : 25); } catch { /* niente vibrazione */ }
      },
    };

    ui.openSheet(`<div class="cf-top"><h2>${ui.esc(plan.title)}</h2><button type="button" class="btn alt" data-cf-quit>Lascia stare</button></div>
      <div class="cf-step"><b id="cfTitle"></b><small id="cfNum"></small></div>
      <p class="cf-hint" id="cfHint" aria-live="polite"></p>
      <div class="cf-time" id="cfTime" aria-hidden="true"><i></i></div>
      <svg class="cf-svg" id="cfSvg" viewBox="0 0 ${W} ${H}"><g>${kitchenBg()}</g><g id="cfBase"></g><g id="cfLive"></g><g id="cfPet"></g><g id="cfHand" class="cf-hand"></g><g id="cfFx"></g></svg>
      <div class="cf-dots" id="cfDots">${steps.map(() => '<i></i>').join('')}</div>`, 'chef', true);
    const svg = document.getElementById('cfSvg');
    const baseG = document.getElementById('cfBase');
    const live = document.getElementById('cfLive');
    const petG = document.getElementById('cfPet');
    const handG = document.getElementById('cfHand');
    const fxG = document.getElementById('cfFx');
    const timeEl = document.getElementById('cfTime');
    const timeBar = timeEl.firstElementChild;
    // Coordinate del tocco: la matrice si calcola una volta per gesto (il foglio non si muove mentre si tocca).
    const pt = (e) => {
      if (!inv) { const m = svg.getScreenCTM(); inv = m ? m.inverse() : null; }
      if (!inv) return { x: 0, y: 0 };
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(inv);
      return { x: q.x, y: q.y };
    };
    // I gesti trascinati (o tenuti premuti) seguono un dito solo; i tocchi semplici accettano più dita.
    const dragStep = () => cur && (cur.move || cur.up);
    svg.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // un secondo dito non disturba il gesto in corso (un dito «primario» vuol dire che gli altri sono già su)
      if (activeId !== null && dragStep() && !e.isPrimary) return;
      inv = null;
      activeId = e.pointerId;
      try { svg.setPointerCapture(e.pointerId); } catch { /* niente */ }
      lastTouch = stepT;
      if (!handOff) { handOff = true; handG.classList.add('off'); }
      if (cur && !cur.done && cur.down) cur.down(pt(e));
    });
    svg.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId || !cur || cur.done || !cur.move) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : null;
      if (list && list.length > 1) for (const c of list) cur.move(pt(c));
      else cur.move(pt(e));
    });
    const up = (e) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      lastTouch = stepT;
      if (cur && !cur.done && cur.up) cur.up(pt(e));
    };
    svg.addEventListener('pointerup', up);
    svg.addEventListener('pointercancel', up);
    svg.addEventListener('lostpointercapture', (e) => { if (e.pointerId === activeId) up(e); });
    svg.addEventListener('contextmenu', (e) => e.preventDefault());
    document.querySelector('#sheetBody [data-cf-quit]').addEventListener('click', () => finish(true));

    function next() {
      i++;
      if (i >= steps.length) { finish(false); return; }
      const def = steps[i];
      cur = STEPS[def.type](def, ctx);
      stepT = 0; lastTouch = 0; baseKey = liveKey = handKey = null; timeK = -1; // null: il prossimo disegno rifà tutto
      handOff = false; handG.classList.remove('off'); activeId = null;
      document.getElementById('cfTitle').textContent = cur.title;
      document.getElementById('cfNum').textContent = `passo ${i + 1} di ${steps.length}`;
      document.getElementById('cfHint').textContent = cur.hint;
      document.querySelectorAll('#cfDots i').forEach((d, k) => { d.className = k < i ? 'ok' : k === i ? 'on' : ''; });
    }
    function finish(quit) {
      if (ended) return;
      ended = true;
      cancelAnimationFrame(raf);
      if (quit) { resolve(null); return; }
      const score = Math.round(grades.reduce((a, b) => a + b, 0) / Math.max(1, grades.length));
      resolve({ score, grades });
    }
    function loop(now) {
      if (ended) return;
      if (!svg.isConnected) { finish(true); return; } // il foglio è stato chiuso
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      if (cur) {
        stepT += dt;
        if (cur.tick) cur.tick(dt);
        if (!cur.done && stepT > cur.limit) { if (cur.finish) cur.finish(); else { cur.done = true; cur.score = 0; } if (!fx.length) ctx.pop(160, 70, (cur.score || 0) / 100); }
        if (cur.done && !nextAt) { grades.push(cur.score || 0); nextAt = now + 1000; }
        if (nextAt && now >= nextAt) { nextAt = 0; next(); }
      }
      if (ended || !cur) return;
      // disegno: ogni livello si rifà solo se è cambiato
      const b = cur.base ? cur.base() : '';
      if (b !== baseKey) { baseG.innerHTML = b; baseKey = b; }
      const m = cur.draw();
      if (m !== liveKey) { live.innerHTML = m; liveKey = m; }
      const ex = now < petUntil ? petExpr : 'happy';
      if (pet && ex !== petKey) { petG.innerHTML = `<g transform="translate(262 238) scale(.42)">${ui.A.petMarkup(pet, ex, { form: petForm, age: petAge })}</g>`; petKey = ex; }
      // il dito torna a mostrare il gesto se non si tocca da un po'
      if (handOff && !cur.done && activeId === null && stepT - lastTouch > 4) { handOff = false; handG.classList.remove('off'); }
      const h = cur.done ? null : cur.hand;
      const hk = h ? `${h.kind}${h.x},${h.y}` : '';
      if (hk !== handKey) { handG.innerHTML = handMarkup(h, still); handKey = hk; }
      // il tempo che resta, solo con transform (niente layout)
      const left = cur.done ? timeK : Math.max(0, 1 - stepT / cur.limit);
      if (Math.abs(left - timeK) > 0.004) {
        timeK = left;
        timeBar.style.transform = `scaleX(${left.toFixed(3)})`;
        timeEl.classList.toggle('late', left < .25);
      }
      // le scritte "Perfetto!": ogni nodo resta finché vive, così la sua animazione non riparte
      for (let k = fx.length - 1; k >= 0; k--) if (fx[k].until <= now) { const f = fx[k]; if (f.node) f.node.remove(); fx.splice(k, 1); }
      for (const f of fx) {
        if (f.node) continue;
        f.node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        f.node.setAttribute('transform', `translate(${f.x.toFixed(1)} ${f.y})`);
        f.node.innerHTML = `<g class="cf-pop"><text text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="${f.small ? 18 : 30}" fill="${f.color}" stroke="#fff" stroke-width="5" paint-order="stroke">${f.text}</text></g>`;
        fxG.appendChild(f.node);
      }
      raf = requestAnimationFrame(loop);
    }
    next();
    raf = requestAnimationFrame(loop);
  });
}

// ---------- i piani delle ricette ----------
// Ricette base (teglie e pentole).
export const BASIC_PLANS = {
  biscotti: { title: 'Biscotti', steps: [{ type: 'crack', n: 1 }, { type: 'pour', kind: 'farina' }, { type: 'pour', kind: 'zucchero' }, { type: 'stir', colors: ['#fff4dc', '#f6dcaa'], title: 'Impasta' }, { type: 'roll' }, { type: 'cutter', n: 4 }, { type: 'heat', oven: true, items: 'cookies' }] },
  zuppa: { title: 'Zuppa di verdure', steps: [{ type: 'chop', what: 'verdure', n: 4, title: 'Taglia le carote' }, { type: 'chop', what: 'zucchina', n: 4, title: 'Taglia le zucchine' }, { type: 'pour', kind: 'latte' }, { type: 'stir', pot: true, colors: ['#ffffff', '#ffae3d'] }, { type: 'heat', color: '#ffae3d' }, { type: 'shake', pot: true, color: '#ffae3d', n: 4 }] },
};
// Piatti speciali: il piano dipende dagli ingredienti scelti (così non svela la ricetta prima di cucinarla).
export function planFor(ings) {
  const has = (x) => ings.includes(x);
  const fruit = ings.filter(x => x === 'mela' || x === 'fragole');
  const chops = fruit.map(f => ({ type: 'chop', what: f, n: 3, title: f === 'mela' ? 'Taglia la mela' : 'Taglia le fragole' }));
  const fruitColor = has('fragole') ? '#ff8fb0' : has('mela') ? '#cdeb8f' : '#fff4dc';
  if (has('zuppa')) return [...chops, { type: 'stir', pot: true, colors: ['#ffae3d', has('latte') ? '#fff0c8' : '#ffc23d'] }, { type: 'heat', color: '#ffae3d' }];
  if (has('biscotto') && fruit.length) return [...chops, { type: 'stir', colors: ['#f6dcaa', fruitColor], title: 'Impasta' }, { type: 'heat', oven: true, items: 'cake' }];
  if (has('biscotto') && has('latte')) return [{ type: 'pour', kind: 'latte' }, { type: 'pour', kind: 'inzuppa' }];
  if (fruit.length && has('latte')) return [...chops, { type: 'pour', kind: 'latte' }, { type: 'pour', kind: 'frulla', color: fruitColor }];
  if (fruit.length) return [...chops, { type: 'shake', sugar: true, n: 5 }];
  return [{ type: 'stir', colors: ['#fff4dc', '#c9b3d6'] }, { type: 'heat' }];
}
