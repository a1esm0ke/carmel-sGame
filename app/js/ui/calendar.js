// Modulo "calendar": l'interfaccia del calendario di coppia (tappa 23).
// - Il foglio "Il calendario di coppia": la prossima data con il conto alla rovescia, l'elenco delle date
//   (tocca per cambiarla), il modulo per aggiungerne una (giorno con <input type="date">, titolo, icona, ogni anno o una volta).
// - Nella stanza: una piccola etichetta discreta con il conto alla rovescia (tocca per aprire il calendario).
// - Il giorno giusto: festoni, striscione, palloncini e torta (drawItems), il cucciolo dice qualcosa di dolce
//   con i vostri nomi e compare il biglietto della festa (una volta per telefono).
// - Le date si segnano solo qui (il vecchio modulo "Le vostre date" delle Opzioni non c'è più; l'azione 'dates' resta).
import * as CAL from '../features/calendar.js';

const INK = '#2b1838', PINK = '#ff8fa8', SUN = '#ffc23d';
const SEEN_KEY = 'nido.cal.seen';
const st = { ui: null, chip: null, note: null, last: 0, form: null, confirm: null, err: '' };

const CSS = `
.cal-chip { position: absolute; left: 12px; bottom: 14px; z-index: 3; display: inline-flex; align-items: center; gap: 5px; border: 0;
  background: rgba(255,255,255,.86); color: ${INK}; border-radius: 99px; padding: 3px 10px 3px 4px; font: 800 12.5px/1 Nunito, sans-serif;
  box-shadow: 0 2px 0 rgba(43,24,56,.1); min-height: 30px; max-width: 46%; }
.cal-chip svg { width: 24px; height: 24px; flex: none; }
.cal-chip span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cal-chip[hidden] { display: none; }
.cal-chip.today { background: ${SUN}; animation: calpulse 1.8s ease-in-out infinite; }
.cal-chip.soon { background: #fff3d6; }
@keyframes calpulse { 50% { transform: scale(1.06); } }
.cal-note { position: absolute; left: 14px; right: 14px; top: 64px; z-index: 5; background: #fff; border-radius: 20px; padding: 12px 14px;
  box-shadow: 0 6px 0 rgba(43,24,56,.14); border: 2px solid #ffe1e8; animation: calin .4s ease-out; }
@keyframes calin { from { transform: translateY(-14px) scale(.96); opacity: 0; } }
.cal-note .cal-tag { display: inline-flex; align-items: center; gap: 6px; background: ${PINK}; color: #fff; border-radius: 99px; padding: 2px 10px 2px 4px; font: 800 12px Nunito, sans-serif; letter-spacing: .03em; text-transform: uppercase; }
.cal-note .cal-tag svg { width: 20px; height: 20px; }
.cal-note b { display: block; font: 600 19px/1.15 Fredoka, Nunito, sans-serif; margin: 6px 36px 2px 0; }
.cal-note p { margin: 0 0 10px; font-size: 15px; line-height: 1.35; }
.cal-note .cal-x { position: absolute; top: 8px; right: 8px; width: 36px; height: 36px; border: 0; border-radius: 50%; background: #fff6f8; font-size: 20px; line-height: 1; color: #6b5674; }
.cal-note .btn { min-height: 40px; padding: 0 14px; font-size: 15px; }
.cal-next { display: grid; grid-template-columns: 56px 1fr auto; gap: 4px 12px; align-items: center; border-radius: 20px; padding: 12px 14px; margin: 0 0 12px;
  background: linear-gradient(135deg, #ffe1e8, #fff3d6); }
.cal-next svg { width: 56px; height: 56px; grid-row: span 2; }
.cal-next b { font: 600 18px/1.15 Fredoka, Nunito, sans-serif; }
.cal-next small { color: #6b5674; font-weight: 800; font-size: 13.5px; }
.cal-next .cal-n { grid-row: span 2; text-align: center; font: 600 30px/1 Fredoka, Nunito, sans-serif; color: #e23d78; }
.cal-next .cal-n i { display: block; font: 800 11px Nunito, sans-serif; color: #6b5674; font-style: normal; text-transform: uppercase; letter-spacing: .04em; margin-top: 2px; }
.cal-next.today { background: linear-gradient(135deg, #ffc23d, #ff8fa8); }
.cal-next.today .cal-n, .cal-next.today small { color: ${INK}; }
.cal-list { display: grid; gap: 8px; margin: 6px 0 12px; }
.cal-row { display: grid; grid-template-columns: 40px 1fr auto; gap: 2px 10px; align-items: center; background: #fff6f8; border: 0; border-radius: 16px;
  padding: 9px 12px 9px 9px; text-align: left; font: inherit; color: ${INK}; width: 100%; }
.cal-row:active { transform: scale(.98); }
.cal-row svg { width: 40px; height: 40px; grid-row: span 2; }
.cal-row b { font: 600 16px/1.15 Fredoka, Nunito, sans-serif; min-width: 0; overflow-wrap: anywhere; }
.cal-row small { color: #6b5674; font-weight: 700; font-size: 13px; grid-column: 2; }
.cal-row em { grid-row: span 2; grid-column: 3; font-style: normal; font-weight: 800; font-size: 13px; color: #8a5a3c; text-align: right; white-space: nowrap; }
.cal-row.today { background: #fff3d6; }
.cal-row.today em { color: #e23d78; }
.cal-row.past { opacity: .6; }
.cal-form { background: #fff6f8; border-radius: 20px; padding: 12px; margin: 8px 0 12px; }
.cal-form label.cal-l { display: block; font-weight: 800; font-size: 14px; margin: 10px 0 4px; }
.cal-form input[type=text], .cal-form input[type=date] { width: 100%; box-sizing: border-box; font-size: 16px; min-height: 44px; border-radius: 12px; border: 2px solid #efdbe3; padding: 0 12px; background: #fff; color: ${INK}; font-family: inherit; }
.cal-form input[type=date] { -webkit-appearance: none; appearance: none; display: block; }
.cal-kinds, .cal-who { display: flex; flex-wrap: wrap; gap: 6px; }
.cal-kinds button, .cal-who button { border: 2px solid #efdbe3; background: #fff; border-radius: 99px; padding: 6px 12px; font: 800 14px Nunito, sans-serif; color: ${INK}; min-height: 38px; }
.cal-kinds button.on, .cal-who button.on { background: ${INK}; border-color: ${INK}; color: #fff; }
.cal-kinds button[disabled], .cal-who button[disabled] { opacity: .4; }
.cal-icons { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.cal-icons button { border: 2px solid transparent; background: #fff; border-radius: 12px; padding: 3px; aspect-ratio: 1; display: grid; place-items: center; }
.cal-icons button.on { border-color: ${INK}; }
.cal-icons svg { width: 100%; height: 100%; max-width: 36px; }
.cal-check { display: flex; align-items: center; gap: 10px; margin: 10px 0 0; font-weight: 800; font-size: 14px; min-height: 36px; }
.cal-check input { width: 22px; height: 22px; accent-color: #e23d78; }
.cal-form .row { margin-top: 12px; }
.cal-empty { text-align: center; padding: 8px 6px 4px; }
.cal-empty svg { width: 70px; height: 70px; }
@keyframes calsway { 50% { transform: rotate(5deg); } }
.cal-sway { transform-box: fill-box; transform-origin: top center; animation: calsway 3.2s ease-in-out infinite; }
@keyframes calbob { 50% { transform: translateY(-6px); } }
.cal-bob { animation: calbob 2.6s ease-in-out infinite; }
@keyframes calfl { 50% { opacity: .55; transform: scale(.85); } }
.cal-fl { transform-box: fill-box; transform-origin: center bottom; animation: calfl .5s ease-in-out infinite; }
`;

// ---------- icone (viewBox 0 0 40 40) ----------
const g = (bg, inner) => `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="${bg}"/>${inner}</svg>`;
const HEART = (x, y, s, c) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="${c}"/>`;
export const ICON_ART = {
  cuori: g('#ffe1e8', HEART(15, 19, 1.1, '#ff6b8b') + HEART(25, 23, 1.1, '#e23d78')),
  cuore: g('#ffe1e8', HEART(20, 21, 1.6, '#e23d78') + '<path d="M13 16 q1 -3 4 -3" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/>'),
  anello: g('#fff3d6', '<circle cx="20" cy="24" r="8.5" fill="none" stroke="#e0a52a" stroke-width="3.4"/><path d="M20 15 l-4 -5 h8z" fill="#bfefff" stroke="#6fb6e8" stroke-width="1.2" stroke-linejoin="round"/>'),
  torta: g('#ffe9f2', '<rect x="10" y="20" width="20" height="11" rx="2.5" fill="#fff0f6" stroke="#2b1838" stroke-width="1.4"/><path d="M10 23 q2.5 3 5 0 t5 0 t5 0 t5 0 V20 H10Z" fill="#ff8fb8"/><path d="M20 20 v-6" stroke="#8fd3ff" stroke-width="2.4"/><path d="M20 13 c-2 -2 -1.4 -4 0 -5.4 c1.4 1.4 2 3.4 0 5.4Z" fill="#ffb347"/>'),
  valigia: g('#ffe9d6', '<rect x="10" y="15" width="20" height="16" rx="3" fill="#ff8f3d" stroke="#2b1838" stroke-width="1.4"/><path d="M16 15 v-3 h8 v3" stroke="#2b1838" stroke-width="1.6" fill="none"/><path d="M10 21 h20" stroke="#c96a2a" stroke-width="1.6"/><circle cx="15" cy="26" r="2" fill="#8fd3ff"/>'),
  aereo: g('#e2f2ff', '<path d="M8 22 L30 18 Q34 20 30 22 L8 24Z" fill="#fff" stroke="#3d4a66" stroke-width="1.3" stroke-linejoin="round"/><path d="M18 20 L13 11 H17 L24 19Z M18 23 L13 31 H17 L24 23Z" fill="#c8d8f0" stroke="#3d4a66" stroke-width="1.2" stroke-linejoin="round"/>'),
  stella: g('#fff3c2', '<path d="M20 8 l3.5 7.4 8.1 1 -6 5.6 1.6 8 -7.2-4.1 -7.2 4.1 1.6-8 -6-5.6 8.1-1z" fill="#ffc23d" stroke="#a86a00" stroke-width="1.3" stroke-linejoin="round"/>'),
  fiore: g('#e8f6ee', [0, 72, 144, 216, 288].map(a => `<ellipse cx="20" cy="12.5" rx="4.2" ry="6" fill="#ffb3c5" transform="rotate(${a} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="4.4" fill="#ffc23d"/>'),
  regalo: g('#ece4ff', '<rect x="11" y="18" width="18" height="13" rx="2" fill="#8a5cf6"/><rect x="10" y="15" width="20" height="5" rx="1.5" fill="#a77bff"/><path d="M20 15 v16" stroke="#ffc23d" stroke-width="3"/><path d="M20 15 c-4 -6 -9 -2 0 0 c9 -2 4 -6 0 0Z" fill="#ffc23d"/>'),
  casa: g('#e8f6ee', '<path d="M9 20 L20 11 L31 20" fill="none" stroke="#2fa36b" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 19 v11 h16 v-11" fill="#2fa36b"/>' + HEART(20, 24, 0.55, '#fff')),
  nota: g('#e4ecff', '<path d="M16 28 V12 l12 -3 v15" stroke="#3d7bff" stroke-width="2.6" fill="none" stroke-linejoin="round"/><ellipse cx="13.5" cy="28" rx="4" ry="3" fill="#3d7bff"/><ellipse cx="25.5" cy="24.5" rx="4" ry="3" fill="#3d7bff"/>'),
  sole: g('#fff3c2', Array.from({ length: 8 }, (_, i) => `<path d="M20 6 v4" stroke="#f08a24" stroke-width="2.4" stroke-linecap="round" transform="rotate(${i * 45} 20 20)"/>`).join('') + '<circle cx="20" cy="20" r="7" fill="#ffc23d"/>'),
  luna: g('#e4e2ff', '<path d="M24 9 a11 11 0 1 0 7 17 a9 9 0 0 1 -7 -17z" fill="#fff4c9" stroke="#a86a00" stroke-width="1.3"/><circle cx="11" cy="12" r="1.3" fill="#ffc23d"/><circle cx="31" cy="12" r="1" fill="#ffc23d"/>'),
};
const iconOf = (id) => ICON_ART[id] || ICON_ART.stella;
const CAL_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="9" width="26" height="24" rx="5" fill="#fff" stroke="${INK}" stroke-width="2.2"/><path d="M7 15 a5 5 0 0 1 5 -6 h16 a5 5 0 0 1 5 6z" fill="#c59dff" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M14 6 v6 M26 6 v6" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>${HEART(20, 23, 0.7, '#e23d78')}</svg>`;
const TILE_ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#ece4ff"/>${CAL_ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>`;

// ---------- utilità ----------
const $ = (id) => document.getElementById(id);
const sheetKind = () => { const el = $('sheet'); return el && !el.hidden ? el.dataset.kind : ''; };
const seenMap = (ui) => { const m = ui.store && ui.store.get(SEEN_KEY); return m && typeof m === 'object' ? m : {}; };
function markSeen(ui, key) {
  const m = seenMap(ui);
  m[key] = 1;
  const keys = Object.keys(m);
  if (keys.length > 60) for (const k of keys.slice(0, keys.length - 60)) delete m[k];
  if (ui.store) ui.store.set(SEEN_KEY, m);
}
const petOk = (s) => s && s.phase === 'pet' && s.pet;
function whenText(x) {
  const bits = [CAL.fmtDay(x.e.yearly ? x.o : x.e, !x.e.yearly), x.e.yearly ? 'ogni anno' : 'una volta'];
  if (x.years > 0) bits.push(x.e.kind === 'compleanno' ? `compie ${x.years} anni` : `${x.years}° anno`);
  return bits.join(' · ');
}
function untilShort(days) {
  if (days === 0) return 'oggi!';
  if (days === 1) return 'domani';
  return `tra ${days} g`;
}

// ---------- il foglio ----------
function render(ui) {
  const s = ui.s, t = ui.now(), esc = ui.esc;
  if (!s) return '';
  const up = CAL.upcoming(s, t), past = CAL.past(s, t), n = CAL.count(s);
  let html = '<h2>Il calendario di coppia</h2>';
  if (st.form) return html + formHTML(ui);
  const nx = up[0];
  if (nx) {
    const today = nx.days === 0;
    html += `<div class="cal-next${today ? ' today' : ''}">${iconOf(nx.e.icon)}<b>${esc(nx.title)}</b>
      <div class="cal-n">${today ? 'Oggi' : nx.days}<i>${today ? 'si festeggia' : nx.days === 1 ? 'giorno' : 'giorni'}</i></div>
      <small>${esc(today ? (s.pet ? `${s.pet.name} festeggia con voi!` : 'Si festeggia!') : `${CAL.fmtUntil(nx.days)}, ${CAL.fmtDay(nx.o)}`)}</small></div>`;
  }
  if (!n) {
    html += `<div class="cal-empty">${CAL_ICON}<p>Segnate le vostre date: il giorno in cui vi siete conosciuti, l'anniversario, i compleanni, i viaggi.
      ${s.pet ? esc(s.pet.name) : 'Il cucciolo'} se le ricorda e quel giorno festeggia con voi.</p></div>`;
  } else {
    html += `<div class="cal-list">${up.map(x => `<button type="button" class="cal-row${x.days === 0 ? ' today' : ''}" data-cal-edit="${esc(x.e.id)}">${iconOf(x.e.icon)}<b>${esc(x.title)}</b><em>${x.days === 0 ? 'oggi!' : esc(CAL.fmtUntil(x.days))}</em><small>${esc(whenText(x))}</small></button>`).join('')}</div>`;
    if (past.length) {
      html += `<h3>Già passate</h3><div class="cal-list">${past.map(e => `<button type="button" class="cal-row past" data-cal-edit="${esc(e.id)}">${iconOf(e.icon)}<b>${esc(CAL.titleOf(s, e))}</b><em>passata</em><small>${esc(CAL.fmtDay(e, true))}</small></button>`).join('')}</div>`;
    }
  }
  html += `<div class="row"><button type="button" class="btn" data-cal-add ${n >= CAL.MAX_DATES ? 'disabled' : ''}>Aggiungi una data</button></div>
    <p class="muted">Le date sono di tutti e due: ognuno può aggiungerle, cambiarle o toglierle. Il giorno prima ${s.pet ? esc(s.pet.name) : 'il cucciolo'} ve lo ricorda; quel giorno decora la stanza e vi fa un regalino.</p>`;
  return html;
}

function defaultsFor(ui, kind) {
  const K = CAL.KINDS[kind];
  return { kind, title: '', icon: K.icon, yearly: K.yearly, keepYear: K.years, pid: null };
}
function formHTML(ui) {
  const s = ui.s, esc = ui.esc, F = st.form, K = CAL.KINDS[F.kind];
  const list = CAL.entries(s);
  const taken = (kind, pid) => list.some(e => e.kind === kind && (kind !== 'compleanno' || e.pid === pid) && e.id !== F.id);
  const ids = Object.keys(s.players || {});
  const allBirthdays = ids.every(pid => taken('compleanno', pid));
  let h = `<div class="cal-form">`;
  if (!F.id) {
    h += `<label class="cal-l">Che data è?</label><div class="cal-kinds">${CAL.KIND_IDS.map(k => {
      const dis = (CAL.KINDS[k].unique && taken(k)) || (k === 'compleanno' && allBirthdays);
      return `<button type="button" data-cal-kind="${k}" class="${k === F.kind ? 'on' : ''}" ${dis ? 'disabled' : ''}>${esc(CAL.KINDS[k].label)}</button>`;
    }).join('')}</div>`;
  } else h += `<label class="cal-l">${esc(K.label)}</label>`;
  if (F.kind === 'compleanno') {
    h += `<label class="cal-l">Di chi?</label><div class="cal-who">${ids.map(pid => `<button type="button" data-cal-who="${esc(pid)}" class="${F.pid === pid ? 'on' : ''}" ${F.id || taken('compleanno', pid) ? (F.pid === pid ? '' : 'disabled') : ''}>${esc(s.players[pid].name)}</button>`).join('')}</div>`;
  }
  const ph = K.title || (F.kind === 'compleanno' ? (F.pid ? `Il compleanno di ${s.players[F.pid] ? s.players[F.pid].name : ''}` : 'Il compleanno di…') : F.kind === 'viaggio' ? 'Es. Parigi, finalmente!' : 'Es. Il primo bacio');
  h += `<label class="cal-l" for="calTitle">Titolo${K.title || F.kind === 'compleanno' ? ' (facoltativo)' : ''}</label>
    <input type="text" id="calTitle" maxlength="${CAL.TITLE_MAX}" autocomplete="off" placeholder="${esc(ph)}" value="${esc(F.title)}">
    <label class="cal-l" for="calDate">Il giorno</label>
    <input type="date" id="calDate" value="${esc(F.date || '')}" required>
    <label class="cal-check"><input type="checkbox" id="calYearly" ${F.yearly ? 'checked' : ''}> Ogni anno</label>
    <label class="cal-check" id="calKeepRow" ${F.yearly ? '' : 'hidden'}><input type="checkbox" id="calKeep" ${F.keepYear ? 'checked' : ''}> Conta gli anni (dall'anno che avete scelto)</label>
    <label class="cal-l">Icona</label>
    <div class="cal-icons">${CAL.ICONS.map(id => `<button type="button" data-cal-icon="${id}" class="${F.icon === id ? 'on' : ''}" aria-label="${id}">${iconOf(id)}</button>`).join('')}</div>
    ${st.err ? `<p class="err">${esc(st.err)}</p>` : ''}
    <div class="row"><button type="button" class="btn" data-cal-save>${F.id ? 'Salva' : 'Segna nel calendario'}</button><button type="button" class="btn alt" data-cal-cancel>Annulla</button>
    ${F.id ? `<button type="button" class="btn danger" data-cal-del>${st.confirm === F.id ? 'Tocca ancora per togliere' : 'Togli'}</button>` : ''}</div></div>`;
  return h;
}

// Legge i campi del modulo (per non perdere quello che si è scritto quando si ridisegna).
function readForm() {
  const F = st.form;
  if (!F) return;
  const ti = $('calTitle'), di = $('calDate'), yi = $('calYearly'), ki = $('calKeep');
  if (ti) F.title = ti.value;
  if (di) F.date = di.value;
  if (yi) F.yearly = yi.checked;
  if (ki) F.keepYear = ki.checked;
}
function dateValue(e, ui) {
  const now = CAL.todayOf(ui.s, ui.now());
  let y = e.y;
  if (!y) { y = now.y; if (e.m === 2 && e.d === 29) while (!CAL.leap(y)) y++; }
  return `${y}-${String(e.m).padStart(2, '0')}-${String(e.d).padStart(2, '0')}`;
}

export function openCalendar(ui) {
  if (!ui.s) return;
  ui.openSheet(render(ui), 'calendar');
  bind(ui);
}
function rerender(ui) {
  if (sheetKind() !== 'calendar') return;
  const B = $('sheetBody');
  const P = B && B.closest('.panel'), top = P ? P.scrollTop : 0;
  B.innerHTML = render(ui);
  if (P) P.scrollTop = top;
  bind(ui);
}
function bind(ui) {
  const B = $('sheetBody');
  if (!B) return;
  const on = (sel, fn) => B.querySelectorAll(sel).forEach(el => el.addEventListener('click', (e) => { ui.sfx.tap(); fn(el, e); }));
  on('[data-cal-add]', () => {
    const first = CAL.KIND_IDS.find(k => !(CAL.KINDS[k].unique && CAL.entries(ui.s).some(e => e.kind === k))) || 'altro';
    st.form = defaultsFor(ui, first); st.err = ''; st.confirm = null;
    if (first === 'compleanno') st.form.pid = nextBirthdayPid(ui);
    rerender(ui);
  });
  on('[data-cal-edit]', (el) => {
    const e = CAL.entries(ui.s).find(x => x.id === el.dataset.calEdit);
    if (!e) return;
    st.form = { id: e.id, kind: e.kind, title: e.title || '', icon: e.icon, yearly: e.yearly, keepYear: !!e.y, pid: e.pid || null, date: dateValue(e, ui) };
    st.err = ''; st.confirm = null;
    rerender(ui);
  });
  on('[data-cal-kind]', (el) => {
    readForm();
    const keep = { title: st.form.title, date: st.form.date };
    st.form = { ...defaultsFor(ui, el.dataset.calKind), date: keep.date, title: CAL.KINDS[st.form.kind].title ? '' : keep.title };
    if (st.form.kind === 'compleanno') st.form.pid = nextBirthdayPid(ui);
    st.err = '';
    rerender(ui);
  });
  on('[data-cal-who]', (el) => { readForm(); st.form.pid = el.dataset.calWho; rerender(ui); });
  on('[data-cal-icon]', (el) => { readForm(); st.form.icon = el.dataset.calIcon; B.querySelectorAll('[data-cal-icon]').forEach(b => b.classList.toggle('on', b === el)); });
  on('[data-cal-cancel]', () => { st.form = null; st.err = ''; st.confirm = null; rerender(ui); });
  on('[data-cal-save]', (el) => save(ui, el));
  on('[data-cal-del]', async (el) => {
    const F = st.form;
    if (st.confirm !== F.id) { st.confirm = F.id; readForm(); rerender(ui); return; }
    el.disabled = true;
    const r = await ui.act('calendar.remove', { id: F.id }, true);
    if (r && r.ok) { st.form = null; st.confirm = null; ui.toast(`Tolta dal calendario: ${ui.esc(r.title)}`); }
    else st.err = (r && r.say) || 'Non è andata, riprova.';
    rerender(ui);
  });
  const yi = B.querySelector('#calYearly');
  if (yi) yi.addEventListener('change', () => { const row = B.querySelector('#calKeepRow'); if (row) row.hidden = !yi.checked; });
}
function nextBirthdayPid(ui) {
  const s = ui.s, list = CAL.entries(s);
  const free = Object.keys(s.players || {}).filter(pid => !list.some(e => e.kind === 'compleanno' && e.pid === pid));
  return free.includes(ui.me.pid) ? ui.me.pid : free[0] || null;
}
async function save(ui, btn) {
  readForm();
  const F = st.form;
  if (!F.date) { st.err = 'Scegli il giorno.'; rerender(ui); return; }
  if (F.kind === 'compleanno' && !F.pid) { st.err = 'Di chi è il compleanno?'; rerender(ui); return; }
  const args = { kind: F.kind, title: F.title, icon: F.icon, date: F.date, yearly: !!F.yearly, keepYear: !!F.keepYear, pid: F.pid || undefined };
  btn.disabled = true;
  const r = await ui.act(F.id ? 'calendar.edit' : 'calendar.add', F.id ? { ...args, id: F.id } : args, true);
  if (r && r.ok) {
    st.form = null; st.err = '';
    if (r.party) { ui.closeSheet(); return; } // si festeggia subito: lo fa frame(), con la stanza in vista
    ui.sfx.ding && ui.sfx.ding();
    ui.toast(F.id ? 'Data aggiornata' : `Segnato nel calendario: ${ui.esc(r.title)}`, SUN);
  } else st.err = (r && r.say) || 'Non è andata, riprova.';
  rerender(ui);
}

// ---------- la festa nella stanza ----------
const BANNER = { conosciuti: 'Il vostro giorno', anniversario: 'Buon anniversario!', compleanno: 'Tanti auguri!', viaggio: 'Buon viaggio!', altro: 'Che giorno speciale!' };
function bannerText(ui, x) {
  if (x.e.kind === 'compleanno') return `Auguri ${ui.s.players[x.e.pid] ? ui.s.players[x.e.pid].name : ''}!`.slice(0, 22);
  if (x.e.kind === 'altro' && x.title.length <= 20) return x.title;
  return BANNER[x.e.kind] || BANNER.altro;
}
function decor(ui, list) {
  const x = list[0], kind = x.e.kind, love = kind === 'conosciuti' || kind === 'anniversario';
  const cols = love ? ['#ff4d7a', '#ff9ac6', '#fff', SUN] : ['#ff4d7a', SUN, '#8fd3ff', '#9dd16a', '#c59dff'];
  // festoni in alto, sopra la finestra (sul telefono della scena 390x560 si vede sempre la parte da x≈33 a x≈357)
  const x0 = 38, x1 = 306, y0 = 40, sag = 14, N = 12;
  let out = `<path d="M${x0} ${y0} Q${(x0 + x1) / 2} ${y0 + sag * 2} ${x1} ${y0}" stroke="#c9a14a" stroke-width="1.6" fill="none"/>`;
  out += Array.from({ length: N }, (_, i) => {
    const t = (i + 0.5) / N, px = x0 + t * (x1 - x0), py = y0 + sag * 4 * t * (1 - t);
    const flag = love ? HEART(0, 8, 0.9, cols[i % cols.length]) : `<path d="M-7 0 H7 L0 14Z" fill="${cols[i % cols.length]}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`;
    return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)})"><g class="cal-sway" style="animation-delay:${(i * 0.3).toFixed(1)}s">${flag}</g></g>`;
  }).join('');
  // lo striscione, sulla parete sotto la finestra
  const txt = ui.esc(bannerText(ui, x)), w = Math.min(170, 30 + bannerText(ui, x).length * 7.4), bx = 178;
  out += `<g transform="translate(${bx} 238)"><g class="cal-sway" style="animation-duration:5s"><path d="M${-w / 2 + 10} -26 V-12 M${w / 2 - 10} -26 V-12" stroke="#c9a14a" stroke-width="1.2"/>
    <path d="M${-w / 2} -12 H${w / 2} L${w / 2 - 8} 1 L${w / 2} 14 H${-w / 2} L${-w / 2 + 8} 1Z" fill="${love ? '#ff6b8b' : '#8a5cf6'}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>
    <text x="0" y="6" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="600" font-size="13" fill="#fff">${txt}</text></g></g>`;
  // i palloncini, legati accanto al letto
  const bal = (bx0, by, c, d) => `<g class="cal-bob" style="animation-delay:${d}s"><path d="M${bx0} ${by + 16} Q${bx0 - 4} ${by + 40} 268 446" stroke="#fff" stroke-width="1.4" fill="none"/>`
    + (love ? `<path transform="translate(${bx0} ${by + 4}) scale(1.9)" d="M0 6 C-10 -2 -7 -10 0 -5 C7 -10 10 -2 0 6Z" fill="${c}" stroke="${INK}" stroke-width=".6"/>`
      : `<ellipse cx="${bx0}" cy="${by}" rx="12" ry="15" fill="${c}" stroke="${INK}" stroke-width="1.2"/><ellipse cx="${bx0 - 4}" cy="${by - 5}" rx="3" ry="5" fill="#fff" opacity=".5"/><path d="M${bx0 - 3} ${by + 15} h6 l-3 -3Z" fill="${c}"/>`) + '</g>';
  out += bal(252, 336, cols[0], 0) + bal(276, 314, cols[1], 0.7) + bal(292, 344, cols[2 % cols.length], 1.3);
  out += `<g transform="translate(268 450)"><rect x="-6" y="-5" width="12" height="9" rx="2" fill="#c98a4a" stroke="${INK}" stroke-width="1.2"/></g>`;
  // la torta (o la valigia, per i viaggi), sul pavimento a sinistra
  if (kind === 'viaggio') {
    out += `<g transform="translate(72 470)"><rect x="-24" y="-38" width="48" height="36" rx="6" fill="#ff8f3d" stroke="${INK}" stroke-width="1.6"/><path d="M-8 -38 v-6 h16 v6" stroke="${INK}" stroke-width="2" fill="none"/><path d="M-24 -26 h48" stroke="#c96a2a" stroke-width="2"/><circle cx="-12" cy="-14" r="4.5" fill="#8fd3ff"/><rect x="2" y="-19" width="14" height="8" rx="2" fill="#ffe680"/><circle cx="-16" cy="0" r="3" fill="${INK}"/><circle cx="16" cy="0" r="3" fill="${INK}"/></g>`;
  } else {
    const top = love ? HEART(0, -40, 0.9, '#e23d78') : [-8, 0, 8].map((cx, i) => `<rect x="${cx - 1.5}" y="-44" width="3" height="10" rx="1" fill="${['#8fd3ff', SUN, '#9dd16a'][i]}"/><path class="cal-fl" style="animation-delay:${i * 0.12}s" transform="translate(${cx} -46)" d="M0 2 C-3 -1 -2 -4 0 -7 C2 -4 3 -1 0 2Z" fill="#ffb347"/>`).join('');
    out += `<g transform="translate(72 470)"><ellipse cx="0" cy="0" rx="30" ry="5" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
      <rect x="-22" y="-20" width="44" height="18" rx="4" fill="#fff0f6" stroke="${INK}" stroke-width="1.4"/><path d="M-22 -15 q3.7 5 7.3 0 t7.3 0 t7.3 0 t7.3 0 t7.3 0 t7.3 0 V-20 H-22Z" fill="${love ? '#ff6b8b' : '#ff8fb8'}"/>
      <rect x="-14" y="-34" width="28" height="14" rx="3" fill="${love ? '#ffd1e6' : '#c59dff'}" stroke="${INK}" stroke-width="1.3"/>${top}</g>`;
  }
  return out;
}

// La festa su questo telefono: una volta per data (anche se l'ha già fatta il server mentre il telefono era chiuso).
function pendingParty(ui) {
  const s = ui.s, t = ui.now();
  const seen = seenMap(ui), C = CAL.peek(s);
  for (const x of CAL.todayList(s, t)) {
    if (!C.done[x.key] || seen[x.key]) continue;
    const rec = C.recent.find(r => r.key === x.key) || null;
    return { x, rec };
  }
  return null;
}
function idle(ui) {
  const v = ui.view, sh = $('sheet'), away = $('away');
  if (document.hidden || (sh && !sh.hidden) || (away && !away.hidden) || document.querySelector('#stage .gd-card') || ($('toast') && !$('toast').hidden)) return false;
  if (ui.tutorialBusy && ui.tutorialBusy()) return false; // prima il mini tutorial (js/ui/tutorial.js)
  return v && v.mode === 'idle' && !v.busy && !v.capture;
}
function hideNote() { if (st.note) { st.note.remove(); st.note = null; } }
function showParty(ui, p) {
  const s = ui.s, esc = ui.esc, { x, rec } = p;
  markSeen(ui, x.key);
  const line = rec ? rec.line : CAL.sweetLine(s, x.e, x.o);
  const note = rec ? rec.note : CAL.noteText(s, x.e, x.o, 0);
  const home = petOk(s) && !s.pet.away;
  if (home && !s.pet.asleep) {
    ui.say(line, 5200);
    ui.setAnim('happy', 2200);
    ui.hearts(4);
    ui.sfx.love && ui.sfx.love();
    const cols = ['#ff4d7a', SUN, '#3d7bff', '#2fa36b', '#8a5cf6'];
    for (let i = 0; i < 18; i++) setTimeout(() => ui.star(ui.rand(30, 360), ui.rand(60, 300), cols[i % cols.length]), i * 70);
  }
  const stage = $('stage');
  if (!stage) return;
  hideNote();
  const el = document.createElement('div');
  el.className = 'cal-note';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="cal-tag">${iconOf(x.e.icon)}Oggi</span><b>${esc(x.title)}</b><p>${esc(note)}</p>
    <div class="row" style="margin:0"><button type="button" class="btn" data-cal-note="open">Il calendario</button><button type="button" class="btn alt" data-cal-note="x">Che bello!</button></div>
    <button type="button" class="cal-x" data-cal-note="x" aria-label="Chiudi">×</button>`;
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cal-note]');
    if (!b) return;
    ui.sfx.tap();
    hideNote();
    if (b.dataset.calNote === 'open') openCalendar(ui);
    else if (home && !s.pet.asleep) ui.hearts(2);
  });
  stage.appendChild(el);
  st.note = el;
  setTimeout(() => { if (st.note === el) hideNote(); }, 25000);
}

function chipUpdate(ui) {
  const c = st.chip;
  if (!c) return;
  const s = ui.s;
  const nx = s && petOk(s) && !st.form ? CAL.nextDate(s, ui.now()) : null;
  if (!nx || nx.days > 60) { c.hidden = true; return; }
  c.hidden = false;
  const txt = nx.days === 0 ? `Oggi: ${nx.title}` : `${untilShort(nx.days)}: ${nx.title}`;
  const key = `${nx.e.icon}|${txt}`;
  if (c.dataset.key !== key) {
    c.dataset.key = key;
    c.innerHTML = `${iconOf(nx.e.icon)}<span>${ui.esc(txt)}</span>`;
    c.setAttribute('aria-label', `Calendario di coppia. ${txt}`);
  }
  c.classList.toggle('today', nx.days === 0);
  c.classList.toggle('soon', nx.days === 1);
}

export default {
  id: 'calendar',
  games: [],
  install(ui) {
    st.ui = ui;
    const style = document.createElement('style');
    style.id = 'calendar-style';
    style.textContent = CSS;
    document.head.appendChild(style);
    ui.openCalendar = () => openCalendar(ui);
    const stage = $('stage');
    if (stage) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'cal-chip'; b.id = 'calChip'; b.hidden = true;
      b.addEventListener('click', () => { ui.sfx.tap(); openCalendar(ui); });
      stage.appendChild(b);
      st.chip = b;
    }
    document.addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-cal-open]');
      if (!b) return;
      ui.sfx.tap();
      openCalendar(ui);
    });
  },
  onEvent(ev, ui, mine) {
    const r = ev.result || {};
    if (!r.ok) return;
    if (!mine) {
      const what = ev.type === 'calendar.add' ? 'ha segnato una data' : ev.type === 'calendar.edit' ? 'ha cambiato una data' : 'ha tolto una data';
      ui.toastBy(ev.by, `${what}: ${ui.esc(r.title || '')}`);
    }
    if (ui.redrawRoom) ui.redrawRoom();
    if (!st.form) rerender(ui);
  },
  drawItems(ui) {
    const s = ui.s;
    if (!petOk(s)) return '';
    const list = CAL.todayList(s, ui.now());
    if (!list.length) return '';
    try { return decor(ui, list); } catch (err) { console.error(err); return ''; }
  },
  frame(ui) {
    const r = performance.now();
    if (r - st.last < 1000) return;
    st.last = r;
    const s = ui.s;
    if (!s || !ui.me) return;
    chipUpdate(ui);
    if (sheetKind() !== 'calendar' && st.form) { st.form = null; st.err = ''; }
    if (!petOk(s) || !idle(ui)) return;
    const p = pendingParty(ui);
    if (p) showParty(ui, p);
  },
  diaryOptions(ui) {
    const n = ui.s ? CAL.count(ui.s) : 0;
    return `<h3>Il calendario di coppia</h3><p class="muted">${n ? `${n} ${n === 1 ? 'data segnata' : 'date segnate'}: anniversario, compleanni, viaggi e tutto il resto.` : 'Il giorno in cui vi siete conosciuti, l\'anniversario, i compleanni, i viaggi: lui festeggia con voi.'}</p>
      <div class="row"><button type="button" class="btn alt" data-cal-open>Apri il calendario</button></div>`;
  },
  diary(ui) {
    const s = ui.s, esc = ui.esc;
    if (!s) return '';
    const up = CAL.upcoming(s, ui.now(), 6);
    return up.length ? `<div class="cal-list">${up.map(x => `<div class="cal-row${x.days === 0 ? ' today' : ''}">${iconOf(x.e.icon)}<b>${esc(x.title)}</b><em>${x.days === 0 ? 'oggi!' : esc(CAL.fmtUntil(x.days))}</em><small>${esc(whenText(x))}</small></div>`).join('')}</div>` : '';
  },
  diaryTiles(ui) {
    const s = ui.s;
    if (!s || !s.pet) return [];
    const n = CAL.count(s), nx = CAL.nextDate(s, ui.now());
    return [{ id: 'calendario', label: 'Calendario', count: nx ? (nx.days === 0 ? 'oggi si festeggia' : CAL.fmtUntil(nx.days)) : `${n} date`, icon: TILE_ICON, section: 'calendar', open: 'calendario', openLabel: 'Apri il calendario', empty: 'Ancora nessuna data: segnate la prima dal calendario.' }];
  },
};
