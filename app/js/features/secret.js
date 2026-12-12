// Modulo "secret": i segreti di Nido (easter egg). Regole pure (server e telefoni).
// Si scoprono per caso (o perché qualcuno ve li suggerisce); il server controlla che siano veri
// e dà un premio la prima volta. Non stanno nei cataloghi normali: solo nel Diario, Collezioni, Segreti.
//   caramella — un bigliettino con il nome Carmela (o "caramella")
//   girlpower — un bigliettino femminista (femminismo, girl power, parità, sorellanza…)
//   mimosa    — l'8 marzo, toccare la mimosa sul davanzale
//   melodia  — allo xilofono: do la re mi mi la la (C-A-R-M-E-L-A)            → js/features/xylo.js
//   caramello — ai fornelli: zucchero + burro, la prima ricetta segreta               → js/features/cook.js
//   mou      — ai fornelli: caramello già scoperto, poi zucchero + burro + latte      → js/features/cook.js
//   tramonto — lei porta il cucciolo in collina tra le 19 e le 20                → js/features/walk.js
//   stelle   — di notte, toccare in ordine le cinque stelle a forma di M alla finestra
//   spilla   — il 25 novembre, una passeggiata al mercato: una spilla rossa       → js/features/walk.js
//   (l'8 marzo la passeggiata al mercato porta le mimose: è un altro modo di trovare la mimosa)
// Stato in s.secret = { found: { key: { at, by, n } } }.
import * as S from '../sim.js';

export const SECRETS = {
  caramella: { id: 'caramella', label: 'Un nome bellissimo',        hint: 'Scrivete sulla bacheca il nome più dolce che conoscete.', coins: 8 },
  girlpower: { id: 'girlpower', label: 'Il cucciolo femminista',    hint: 'Un bigliettino su qualcosa in cui credete.', coins: 8 },
  mimosa:    { id: 'mimosa',    label: 'La prima mimosa',           hint: 'Un giorno di marzo, sul davanzale, spunta qualcosa di giallo.', coins: 8 },
  melodia:  { id: 'melodia',  label: 'La canzone di Carmela',       hint: 'Un nome si può anche suonare. Sette note.', coins: 12 },
  caramello: { id: 'caramello', label: 'Il caramello',              hint: 'Ai fornelli, due cose dolci insieme: diventano d\'oro.', coins: 8 },
  mou:      { id: 'mou',      label: 'Caramelle mou',               hint: 'Prima il caramello, poi un goccio di latte in più. Dolcissime.', coins: 12 },
  tramonto: { id: 'tramonto', label: 'La caramella con la M',       hint: 'Una passeggiata in alto, quando il sole va giù. Con lei.', coins: 15 },
  stelle:   { id: 'stelle',   label: 'Una lettera tra le stelle',   hint: 'Di notte, alla finestra, alcune stelle disegnano una lettera.', coins: 12 },
  spilla:   { id: 'spilla',   label: 'La spilla rossa',             hint: 'Il 25 novembre, al mercato, c\'è qualcosa di rosso.', coins: 12 },
};
// Le note di C-A-R-M-E-L-A sulle barre dello xilofono (0 = Do … 7 = Do alto): C=do, A=la, R=re, M=mi, E=mi, L=la, A=la.
export const CARMELA_TUNE = [0, 5, 1, 2, 2, 5, 5];
// Le cinque stelle della M, nell'ordine in cui si tocca (da in basso a sinistra, su, giù nel mezzo, su, giù a destra).
export const M_STARS = [[52, 136], [56, 94], [76, 122], [96, 94], [100, 136]];
export const SUNSET = { from: 19, to: 20 };

export const isCarmela = (name) => /^\s*carm/i.test(String(name || ''));
export const isWomensDay = (s, t) => S.dateKey(t, s.tz).endsWith('-03-08');
// 25 novembre: giornata internazionale contro la violenza sulle donne.
export const isNov25 = (s, t) => S.dateKey(t, s.tz).endsWith('-11-25');
export const isNight = (s, t) => { const h = S.hourOf(t, s.tz); return h >= 21 || h < 5.5; };
export const foundOf = (s) => (s && s.secret && s.secret.found) || {};
export const NOTE_RE = {
  caramella: /carmel|caramell/i,
  girlpower: /femmini|girl\s*power|parit[aà]|sorellanza|le donne|8\s*marzo|ugua(li|glianza)/i,
};
// Quale segreto nasconde questo testo (per i bigliettini)? Il primo che combacia, o null.
export function noteSecret(text) {
  for (const [k, re] of Object.entries(NOTE_RE)) if (re.test(String(text || ''))) return k;
  return null;
}

// La sequenza di note contiene la canzone di Carmela?
export function hasTune(seq, tune = CARMELA_TUNE) {
  if (!Array.isArray(seq) || seq.length < tune.length) return false;
  const a = seq.slice(-64).map(Number);
  outer: for (let i = 0; i + tune.length <= a.length; i++) {
    for (let j = 0; j < tune.length; j++) if (a[i + j] !== tune[j]) continue outer;
    return true;
  }
  return false;
}

// Segna un segreto come trovato (dagli altri moduli o dall'azione qui sotto).
// Ritorna { key, first, coins } oppure { key, again } se era già stato trovato.
export function reveal(s, t, key, by) {
  const d = SECRETS[key];
  if (!d) return null;
  s.secret = s.secret || { found: {} };
  s.secret.found = s.secret.found || {};
  const e = s.secret.found[key];
  if (e) { e.n = (e.n || 1) + 1; return { key, again: true }; }
  s.secret.found[key] = { at: t, by: by || null, n: 1 };
  const coins = S.earn(s, d.coins);
  S.firstTime(s, `secret.${key}`, t, `Segreto scoperto: ${d.label.toLowerCase()}`);
  S.log(s, t, `${S.whoName(s, by) || 'Qualcuno'} ha scoperto un segreto: ${d.label.toLowerCase()}.`, 'secret', by);
  if (s.pet) s.pet.mood = S.clamp(s.pet.mood + 10);
  return { key, first: true, coins };
}

// Solo i segreti che si scoprono dal telefono (bigliettini, mimosa, stelle); gli altri li segnano i loro moduli.
function found(s, t, args, by) {
  const key = args && args.key;
  if (!['caramella', 'girlpower', 'mimosa', 'stelle'].includes(key)) return S.res(false, 'Nessun segreto qui.', 'neutral');
  if (s.phase !== 'pet' || !s.pet || s.pet.away) return S.res(false, 'Non ancora.', 'neutral');
  if (NOTE_RE[key]) {
    const mine = (s.notes || []).filter(n => n.by === by && t - n.at < 10 * S.MIN);
    if (!mine.some(n => NOTE_RE[key].test(n.text))) return S.res(false, 'Nessun segreto qui.', 'neutral');
  }
  if (key === 'mimosa' && !isWomensDay(s, t)) return S.res(false, 'Non è il giorno giusto.', 'neutral');
  if (key === 'stelle' && !isNight(s, t)) return S.res(false, 'Di giorno le stelle non si vedono.', 'neutral');
  return S.res(true, '', 'love', reveal(s, t, key, by));
}

// Il cucciolo chiamato Carmela: un nome da regina.
function onHatch(s, t) {
  if (s.pet && isCarmela(s.pet.name)) S.firstTime(s, 'secret.regina', t, `Un nome da regina: ${s.pet.name}`);
}

function onVisit(s, t) {
  if (s.phase === 'pet' && isNov25(s, t)) return '25 novembre: nel nido ci si vuole bene e ci si rispetta, sempre. Oggi c\'è un po\' di rosso.';
  if (s.phase !== 'pet' || !isWomensDay(s, t)) return null;
  const her = Object.keys(s.players || {}).find(id => isCarmela(S.whoName(s, id)));
  return her ? `8 marzo: auguri a tutte le donne del nido, e a ${S.whoName(s, her)} un po' di più. Sul davanzale c'è una mimosa!` : '8 marzo: sul davanzale è spuntata una mimosa!';
}

// I segreti con una data: finché non li trovate, nel Diario compaiono solo nel loro giorno (js/ui/secret.js).
export const DATED = { mimosa: isWomensDay, spilla: isNov25 };
export const shownOn = (s, t, key) => !Object.prototype.hasOwnProperty.call(DATED, key) || DATED[key](s, t);

export default {
  id: 'secret',
  actions: { found },
  quiet: [],
  onHatch,
  onVisit,
};
