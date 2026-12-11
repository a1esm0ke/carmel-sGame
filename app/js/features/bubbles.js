// Modulo "bubbles": Acchiappa le bolle. Le bolle volano solo sul telefono;
// alla fine il telefono manda una sola azione bubbles.play { popped } e qui si decide l'effetto.
import * as S from '../sim.js';

export const MAX_POPPED = 150;   // più di così in una partita non è credibile
export const DAILY_COINS = 6;    // zampette al giorno da questo gioco

// Si può giocare? Ritorna un risultato di errore o null.
export function bubblesReady(s) {
  const e = S.petReady(s);
  if (e) return e;
  if (s.pet.asleep) return S.res(false, 'Zzz… sta dormendo: le bolle le guarda domani.', 'sleep');
  return null;
}

// La sera (dalle 18 alle 23) le bolle lo rilassano di più.
export const isEvening = (s, t) => { const h = S.hourOf(t, s.tz); return h >= 18 && h < 23; };

export default {
  id: 'bubbles',
  actions: {
    play(s, t, args, by) {
      const e = bubblesReady(s);
      if (e) return e;
      const p = s.pet;
      const g = s.bubbles || (s.bubbles = { plays: [], day: null });
      const popped = Math.max(0, Math.min(MAX_POPPED, Math.floor(Number.isFinite(+args.popped) ? +args.popped : 0)));
      g.plays = (g.plays || []).filter(x => t - x < S.HOUR);
      const n = g.plays.length;
      g.plays.push(t);
      const evening = isEvening(s, t);
      const gain = (3 + Math.min(popped, 30) * 0.25) * (evening ? 1.5 : 1) / (1 + n * 0.4);
      p.mood = S.clamp(p.mood + gain);
      p.energy = S.clamp(p.energy - Math.min(6, 1 + popped * 0.08));
      S.care(s, t, by, n < 3 ? 2 : 1);
      S.count(p, 'bubbles');

      const key = S.dateKey(t, s.tz);
      if (!g.day || g.day.key !== key) g.day = { key, coins: 0 };
      const want = popped >= 20 ? 2 : popped >= 5 ? 1 : 0;
      const coins = Math.max(0, Math.min(want, DAILY_COINS - g.day.coins));
      if (coins) { S.earn(s, coins); g.day.coins += coins; }

      S.firstTime(s, 'bolle', t, 'Le prime bolle di sapone');
      if (n === 0) {
        const who = S.whoName(s, by);
        S.log(s, t, `${who ? `${who} ha soffiato bolle di sapone` : 'Bolle di sapone'}: ${p.name} ne ha scoppiate ${popped}.`, 'play', by);
      }
      let say;
      if (popped === 0) say = 'Le ha guardate volare via, incantato.';
      else if (evening) say = `${popped === 1 ? 'Una bolla' : `${popped} bolle`}! Che sera rilassante.`;
      else say = popped >= 20 ? `${popped} bolle! È un campione.` : `${popped === 1 ? 'Una bolla' : `${popped} bolle`} scoppiate!`;
      return S.res(true, say, popped >= 10 ? 'love' : 'happy', { coins, popped, evening });
    },
  },
  quiet: [],
  tick: null,
  notify: null,
};
