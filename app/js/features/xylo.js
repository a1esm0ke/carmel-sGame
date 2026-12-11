// Modulo "xylo": il piccolo xilofono. Regole (server e telefoni).
// xylo.notes: note suonate, rimbalzate all'altro telefono (azione "quiet", non cambia lo stato).
// xylo.play: fine della suonata, con il conto delle note e (forse) "Fra Martino".
import * as S from '../sim.js';
import * as SE from './secret.js';

export const BARS = 8;                // Do Re Mi Fa Sol La Si Do
export const MAX_BATCH = 16;
export const DAILY_COINS = 4;
// "Fra Martino, campanaro": Do Re Mi Do, Do Re Mi Do, Mi Fa Sol, Mi Fa Sol
export const TUNE = [0, 1, 2, 0, 0, 1, 2, 0, 2, 3, 4, 2, 3, 4];

// La sequenza contiene l'inizio di Fra Martino?
export function hasMelody(seq) {
  if (!Array.isArray(seq) || seq.length < TUNE.length) return false;
  const a = seq.slice(-64).map(Number);
  outer: for (let i = 0; i + TUNE.length <= a.length; i++) {
    for (let j = 0; j < TUNE.length; j++) if (a[i + j] !== TUNE[j]) continue outer;
    return true;
  }
  return false;
}

// Note valide: [barra 0..7, ms dal primo colpo 0..8000], al massimo MAX_BATCH.
export function cleanNotes(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const n of list.slice(0, MAX_BATCH)) {
    const i = Array.isArray(n) ? Number(n[0]) : Number(n);
    const dt = Array.isArray(n) ? Number(n[1]) : 0;
    if (!Number.isInteger(i) || i < 0 || i >= BARS) continue;
    out.push([i, Number.isFinite(dt) ? Math.max(0, Math.min(8000, Math.round(dt))) : 0]);
  }
  return out;
}

function box(s, t) {
  const x = s.xylo = s.xylo || {};
  const day = S.dateKey(t, s.tz);
  if (x.day !== day) { x.day = day; x.coins = 0; }
  x.recent = (x.recent || []).filter(v => t - v < S.HOUR);
  return x;
}

function notes(s, t, args) {
  const list = cleanNotes(args.notes);
  if (!list.length) return S.res(false, '', null);
  return { ok: true, notes: list };
}

function play(s, t, args, by) {
  const no = S.petReady(s);
  if (no) return no;
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo.', 'sleep');
  const count = Math.max(0, Math.min(999, Math.round(Number(args.count)) || 0));
  // la melodia si crede solo se la sequenza la contiene davvero
  const seq = Array.isArray(args.seq) ? args.seq.slice(0, 64) : [];
  const melody = hasMelody(seq);
  const secret = SE.hasTune(seq) ? SE.reveal(s, t, 'melodia', by) : null;
  if (count < 4 && !melody && !secret) return S.res(true, 'Suona ancora un po\'!', 'neutral', { count, melody: false, coins: 0 });

  const x = box(s, t);
  const n = x.recent.length;
  x.recent.push(t);
  p.mood = S.clamp(p.mood + (Math.min(10, 3 + count / 4) + (melody ? 4 : 0)) / (1 + n * 0.4));
  p.energy = S.clamp(p.energy - 2);
  S.care(s, t, by, n < 3 ? 2 : 0.5);
  S.count(p, 'xylo');

  const want = melody ? 2 : count >= 12 ? 1 : 0;
  const coins = S.earn(s, Math.max(0, Math.min(want, DAILY_COINS - x.coins)));
  x.coins += coins;

  S.firstTime(s, 'xilofono', t, 'La prima suonata allo xilofono');
  if (melody) S.firstTime(s, 'framartino', t, 'Il primo ballo su Fra Martino');
  const who = S.whoName(s, by);
  if (n === 0) {
    S.log(s, t, melody
      ? `${who || 'Qualcuno'} ha suonato Fra Martino e ${p.name} ha ballato.`
      : `${who || 'Qualcuno'} ha suonato lo xilofono per ${p.name}.`, 'play', by);
  }
  return S.res(true, melody ? 'Din don dan! Ancora!' : 'Che bella musica!', 'happy', { count, melody, coins, secret });
}

export default {
  id: 'xylo',
  actions: { notes, play },
  quiet: ['notes'],
  tick: null,
  notify: null,
};
