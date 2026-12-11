// Modulo "hide": Nascondino. Regole (server e telefoni).
// Due modi: "treat" (nascondi un biscotto, lui lo cerca) e "seek" (si nasconde lui, lo cerchi tu).
// La partita si gioca tutta sul telefono; alla fine arriva una sola azione: hide.result.
import * as S from '../sim.js';

export const DAILY_COINS = 6;
export const MODES = ['treat', 'seek'];

// Stato del modulo: monete di oggi e partite dell'ultima ora (per non gonfiare l'umore all'infinito).
function box(s, t) {
  const h = s.hide = s.hide || {};
  const day = S.dateKey(t, s.tz);
  if (h.day !== day) { h.day = day; h.coins = 0; }
  h.recent = (h.recent || []).filter(x => t - x < S.HOUR);
  return h;
}

function result(s, t, args, by) {
  const no = S.petReady(s);
  if (no) return no;
  const p = s.pet;
  if (p.asleep) return S.res(false, 'Zzz… sta dormendo.', 'sleep');
  const mode = MODES.includes(args.mode) ? args.mode : null;
  if (!mode) return S.res(false, 'Questo gioco non lo conosco.', 'neutral');
  const tries = Math.max(1, Math.min(12, Math.round(Number(args.tries)) || 1));
  const found = args.found !== false;

  const h = box(s, t);
  const n = h.recent.length;
  h.recent.push(t);
  p.mood = S.clamp(p.mood + 10 / (1 + n * 0.4));
  p.energy = S.clamp(p.energy - 3);
  if (mode === 'treat' && found) p.full = S.clamp(p.full + 4);
  S.care(s, t, by, n < 3 ? 2 : 0.5);
  S.count(p, 'hide');

  const want = !found ? 0 : mode === 'seek' && tries <= 2 ? 2 : 1;
  const coins = S.earn(s, Math.max(0, Math.min(want, DAILY_COINS - h.coins)));
  h.coins += coins;

  S.firstTime(s, 'nascondino', t, 'Il primo nascondino');
  const who = S.whoName(s, by);
  if (n === 0) {
    S.log(s, t, mode === 'treat'
      ? `${who || 'Qualcuno'} ha nascosto un biscotto e ${p.name} l'ha trovato.`
      : `${who || 'Qualcuno'} ha giocato a nascondino con ${p.name}.`, 'play', by);
  }
  let say;
  if (mode === 'treat') say = found ? 'Gnam! Trovato!' : 'Dov\'era finito?';
  else if (!found) say = 'Ero qui! Ihihi!';
  else say = tries === 1 ? 'Subito?! Che occhio!' : 'Mi hai trovato!';
  return S.res(true, say, 'happy', { mode, found, tries, coins });
}

export default {
  id: 'hide',
  actions: { result },
  quiet: [],
  tick: null,
  notify: null,
};
