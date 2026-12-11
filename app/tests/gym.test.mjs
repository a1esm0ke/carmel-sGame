// Allenamenti: regole sul server.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import gym, {
  KINDS, WEIGHTS, GEAR, PROGRESS, COUNTDOWN, WAIT, GRACE, DAILY_COINS, COACH_BONUS,
  levelOf, needFor, scoreCap, quality, xpGain, gymOf, strengthOf, levels, gearRarity, settle,
} from '../js/features/gym.js';
import * as R from '../js/rarity.js';

const A = gym.actions;
const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();

function hatched(seed = 7, t = at(10)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  fresh(s);
  return s;
}
function fresh(s) { Object.assign(s.pet, { energy: 90, mood: 50, full: 90, clean: 90, asleep: false, sick: false }); }

// Una sessione da solo, con un punteggio "da bravo" (q ≈ 1) se non si dice altro.
function solo(s, t, kind = 'boxe', by = 'a', score, extra = {}, sim = true) {
  if (sim) { S.advance(s, t); s.pet.lastCareAt = t; fresh(s); }
  const r0 = A.start(s, t, { kind, ...extra }, by);
  assert.equal(r0.ok, true, r0.say);
  const dur = KINDS[kind].dur;
  const t1 = t + COUNTDOWN + dur;
  if (sim) { S.advance(s, t1); fresh(s); }
  const mult = kind === 'pesi' ? WEIGHTS[extra.weight || 0].mult : 1;
  const sc = score ?? Math.round(KINDS[kind].good * mult * dur / 1000);
  return A.session(s, t1, { kind, score: sc, duration: dur }, by);
}

test('il modulo si registra', () => {
  assert.ok(FEATURES.includes(gym));
  assert.deepEqual(gym.quiet, ['progress']);
  for (const k of ['start', 'join', 'cancel', 'progress', 'session', 'buy', 'equip']) assert.equal(typeof A[k], 'function');
});

test('una sessione da solo: effetti sul cucciolo, zampette, album e primo gancio', () => {
  const s = hatched();
  const p = s.pet, e = p.energy, f = p.full, m = p.mood, c = s.coins;
  const r = solo(s, at(10, 5));
  assert.equal(r.ok, true);
  assert.equal(r.finished, true);
  assert.ok(p.energy < e && p.full < f && p.mood > m);
  assert.ok(s.coins > c);
  assert.ok(s.gym.sweatUntil > at(10, 5));
  assert.ok(s.firsts['gym.primo_gancio']);
  assert.ok(s.firsts.gym);
  assert.deepEqual(r.session.badges.includes('primo_gancio'), true);
  assert.equal(s.gym.best.boxe.score, r.session.total);
  assert.equal(s.gym.pr.a.boxe, r.session.total);
  assert.equal(s.gym.live, null);
  assert.ok(r.session.gain.forza > 0 && r.session.gain.agilita > 0);
});

test('validazione: tetti di punti al secondo, durata mai oltre il tempo vero', () => {
  const s = hatched();
  const t = at(11);
  S.advance(s, t);
  assert.equal(A.session(s, t, { kind: 'boxe', score: 10, duration: 30000 }, 'a').ok, false, 'senza start non vale');
  assert.equal(A.start(s, t, { kind: 'volo' }, 'a').ok, false, 'esercizio inventato');
  assert.equal(A.start(s, t, { kind: 'boxe' }, 'a').ok, true);
  assert.equal(A.start(s, t + 10, { kind: 'corsa' }, 'b').ok, false, 'uno alla volta');
  // troppo presto
  assert.equal(A.session(s, t + COUNTDOWN + 3000, { kind: 'boxe', score: 50, duration: 40000 }, 'a').ok, false);
  // esercizio sbagliato
  assert.equal(A.session(s, t + COUNTDOWN + 20000, { kind: 'corsa', score: 50, duration: 20000 }, 'a').ok, false);
  // dichiara 40 s e un milione di punti dopo 20 s veri: durata tagliata, punti al tetto
  const t1 = t + COUNTDOWN + 20000;
  const r = A.session(s, t1, { kind: 'boxe', score: 1e6, duration: 40000 }, 'a');
  assert.equal(r.ok, true);
  const cap = scoreCap('boxe', 20000 + 2500);
  assert.equal(r.session.scores.a, cap);
  assert.ok(r.session.total <= KINDS.boxe.maxPerSec * 22.5);
  // valori strani
  const s2 = hatched(3);
  S.advance(s2, t); A.start(s2, t, { kind: 'corda' }, 'a');
  const r2 = A.session(s2, t + COUNTDOWN + 30000, { kind: 'corda', score: -5, duration: 'x' }, 'a');
  assert.equal(r2.ok, true);
  assert.equal(r2.session.scores.a, 0);
  const s3 = hatched(4);
  S.advance(s3, t); A.start(s3, t, { kind: 'corsa' }, 'a');
  assert.equal(A.session(s3, t + COUNTDOWN + 30000, { kind: 'corsa', score: 'NaN', duration: 1000 }, 'a').ok, false, 'troppo corta');
  // non si allena se dorme, è stanco o ha fame
  const s4 = hatched(5);
  s4.pet.energy = 10;
  assert.equal(A.start(s4, t, { kind: 'boxe' }, 'a').ok, false);
  fresh(s4); s4.pet.asleep = true;
  assert.equal(A.start(s4, t, { kind: 'boxe' }, 'a').ok, false);
  fresh(s4); s4.pet.full = 5;
  assert.equal(A.start(s4, t, { kind: 'boxe' }, 'a').ok, false);
});

test('qualità e tetti', () => {
  assert.equal(quality('boxe', KINDS.boxe.good * 40, 40000), 1);
  assert.equal(quality('boxe', 1e9, 40000), 1.5);
  assert.ok(quality('boxe', KINDS.boxe.good * 15, 15000) < 0.6, 'le sessioni corte contano meno');
  assert.ok(scoreCap('pesi', 40000, 3) > scoreCap('pesi', 40000, 0));
  for (const k of Object.keys(KINDS)) assert.ok(KINDS[k].maxPerSec > KINDS[k].good * 1.5);
});

test('progressi lenti: rendimenti che calano nello stesso giorno e tetto giornaliero', () => {
  const s = hatched();
  const gains = [];
  for (let i = 0; i < 6; i++) { fresh(s); gains.push(solo(s, at(9 + i * 2, 0, 15), 'pesi').session.gain.forza); }
  for (let i = 1; i < gains.length; i++) assert.ok(gains[i] <= gains[i - 1], 'ogni sessione in più vale meno');
  assert.ok(gains[1] < gains[0] * 0.7);
  assert.ok(s.gym.day.xp.forza <= PROGRESS.dailyCap + 1e-9);
  assert.equal(levelOf(s.gym.xp.forza), 0, 'il primo giorno non basta per il livello 1');
  // il giorno dopo si riparte
  fresh(s);
  const next = solo(s, at(10, 0, 16), 'pesi').session.gain.forza;
  assert.equal(next, gains[0]);
  // livelli: soglie crescenti
  assert.deepEqual([1, 2, 3, 5, 10].map(needFor), [10, 30, 60, 150, 550]);
  assert.equal(levelOf(9.9), 0); assert.equal(levelOf(10), 1); assert.equal(levelOf(1e6), PROGRESS.maxLevel);
});

test('mesi di allenamento: livelli, cinture nelle settimane, forza per gli altri moduli', () => {
  const s = hatched();
  let bronzeDay = null, silverDay = null, goldDay = null, lvl5 = null;
  for (let d = 0; d < 200 && goldDay === null; d++) {
    const day = 1 + d;
    const t = new Date(2026, 1, 1).getTime() + d * S.DAY + 10 * S.HOUR;
    s.pet.form = s.pet.form || null;
    fresh(s);
    solo(s, t, 'boxe', 'a', undefined, {}, false);
    fresh(s);
    solo(s, t + 3 * S.HOUR, 'pesi', 'a', undefined, {}, false);
    const g = s.gym;
    if (!bronzeDay && g.badges.cintura_bronzo) bronzeDay = day;
    if (!silverDay && g.badges.cintura_argento) silverDay = day;
    if (!goldDay && g.badges.cintura_oro) goldDay = day;
    if (!lvl5 && levelOf(g.xp.forza) >= 5) lvl5 = day;
  }
  assert.equal(bronzeDay, 5);
  assert.ok(silverDay >= 15 && silverDay <= 25, `argento al giorno ${silverDay}`);
  assert.ok(goldDay >= 30 && goldDay <= 90, `oro al giorno ${goldDay}`);
  assert.ok(lvl5 >= 25, `forza 5 al giorno ${lvl5}`);
  assert.ok(s.firsts['gym.cintura_oro']);
  assert.ok(s.gym.strength > 1 && s.gym.strength <= 1.3);
  assert.equal(s.gym.strength, strengthOf(s));
});

test('pesi più pesanti: livello di Forza e attrezzo del negozio', () => {
  const s = hatched();
  const t = at(10);
  S.advance(s, t);
  assert.equal(A.start(s, t, { kind: 'pesi', weight: 1 }, 'a').ok, false, '2 kg: serve Forza 2');
  s.gym.xp.forza = needFor(4);
  assert.equal(A.start(s, t, { kind: 'pesi', weight: 1 }, 'a').ok, true);
  A.cancel(s, t + 1, {}, 'a');
  assert.equal(s.gym.live, null);
  const r = A.start(s, t + 2, { kind: 'pesi', weight: 2 }, 'a');
  assert.equal(r.ok, false);
  assert.match(r.say, /negozio/);
  s.coins = 500;
  assert.equal(A.buy(s, t, { id: 'manubri_ferro' }, 'a').ok, true);
  assert.equal(A.start(s, t + 3, { kind: 'pesi', weight: 2 }, 'a').ok, true);
});

test('allenamento in coppia: si aspetta, si raggiunge, i punti si sommano col bonus del coach', () => {
  const s = hatched();
  const t = at(15);
  S.advance(s, t);
  const r0 = A.start(s, t, { kind: 'corda', coop: true }, 'a');
  assert.equal(r0.ok, true);
  assert.equal(r0.live.phase, 'wait');
  assert.equal(A.join(s, t + 100, {}, 'a').ok, false, 'chi l\'ha aperto è già dentro');
  const r1 = A.join(s, t + 2000, {}, 'b');
  assert.equal(r1.ok, true);
  assert.equal(s.gym.live.phase, 'go');
  assert.deepEqual(s.gym.live.players, ['a', 'b']);
  const go = s.gym.live.startedAt, dur = KINDS.corda.dur;
  // punti parziali (azione quiet), col tetto del tempo trascorso
  const pr = A.progress(s, go + 5000, { score: 99999 }, 'b');
  assert.ok(pr.taken <= scoreCap('corda', 7500));
  const t1 = go + dur;
  const ra = A.session(s, t1, { kind: 'corda', score: 300, duration: dur }, 'a');
  assert.equal(ra.ok, true);
  assert.equal(ra.waiting, true);
  assert.equal(A.session(s, t1 + 10, { kind: 'corda', score: 300, duration: dur }, 'a').ok, false, 'una volta sola');
  const rb = A.session(s, t1 + 500, { kind: 'corda', score: 200, duration: dur }, 'b');
  assert.equal(rb.ok, true);
  assert.equal(rb.finished, true);
  assert.equal(rb.session.total, Math.round(500 * (1 + COACH_BONUS)));
  assert.equal(rb.session.coach, true);
  assert.equal(s.gym.team.corda.score, rb.session.total);
  assert.ok(s.firsts['gym.in_coppia']);
  assert.equal(s.gym.coop, 1);
  assert.equal(s.gym.pr.b.corda, 200);
});

test('in coppia: se l\'altro non arriva si annulla; se non manda i punti si chiude lo stesso', () => {
  const s = hatched();
  const t = at(16);
  S.advance(s, t);
  A.start(s, t, { kind: 'boxe', coop: true }, 'a');
  const done = settle(s, t + WAIT + 1);
  assert.equal(done.cancelled, true);
  assert.equal(s.gym.live, null);
  fresh(s);
  A.start(s, t + WAIT + 10, { kind: 'boxe', coop: true }, 'a');
  A.join(s, t + WAIT + 20, {}, 'b');
  const L = s.gym.live, end = L.until;
  A.session(s, end, { kind: 'boxe', score: 400, duration: KINDS.boxe.dur }, 'a');
  assert.ok(s.gym.live);
  S.advance(s, end + GRACE + 2 * S.MIN); // il tick la chiude
  assert.equal(s.gym.live, null);
  assert.equal(s.gym.last.total, 400, 'senza i punti del secondo niente bonus');
});

test('zampette con il tetto giornaliero', () => {
  const s = hatched();
  const c0 = s.coins;
  for (let i = 0; i < 8; i++) { fresh(s); solo(s, at(8 + i, 0, 20), i % 2 ? 'corsa' : 'corda'); }
  assert.ok(s.coins - c0 <= DAILY_COINS);
  assert.ok(s.coins - c0 >= 3);
});

test('attrezzi: comprare, rarità, leggendario bloccato fino alla cintura d\'argento, indossare', () => {
  const s = hatched();
  const t = at(12);
  s.coins = 1000;
  assert.equal(A.buy(s, t, { id: 'nope' }, 'a').ok, false);
  assert.equal(A.buy(s, t, { id: 'guantoni_rossi' }, 'a').ok, false, 'quelli di base ci sono già');
  const r = A.buy(s, t, { id: 'guantoni_blu' }, 'a');
  assert.equal(r.ok, true);
  assert.equal(s.coins, 1000 - GEAR.guantoni_blu.price);
  assert.equal(gymOf(s).gear.gloves, 'guantoni_blu');
  assert.equal(A.buy(s, t, { id: 'guantoni_blu' }, 'a').ok, false, 'una volta sola');
  assert.equal(A.equip(s, t, { id: 'guantoni_rossi' }, 'b').ok, true);
  assert.equal(s.gym.gear.gloves, 'guantoni_rossi');
  assert.equal(A.equip(s, t, { id: 'corda_lucine' }, 'b').ok, false, 'non ce l\'avete');
  assert.equal(gearRarity('guantoni_oro'), R.LEGENDARY);
  assert.equal(gearRarity('guantoni_blu'), R.COMMON);
  assert.equal(gearRarity('corda_lucine'), R.VERY_RARE);
  assert.equal(Object.values(GEAR).filter(d => R.ofItem(d) === R.LEGENDARY).length, 1);
  const lk = A.buy(s, t, { id: 'guantoni_oro' }, 'a');
  assert.equal(lk.ok, false);
  assert.match(lk.say, /cintura d'argento/);
  s.gym.badges.cintura_argento = t;
  assert.equal(A.buy(s, t, { id: 'guantoni_oro' }, 'a').ok, true);
  assert.ok(s.firsts['gym.guantoni_oro']);
  s.coins = 3;
  assert.equal(A.buy(s, t, { id: 'fascia_rosa' }, 'a').ok, false, 'zampette insufficienti');
});

test('xpGain non cambia lo stato e lo stato resta JSON', () => {
  const s = hatched();
  const before = JSON.stringify(s);
  xpGain(s, at(10), 'boxe', 1);
  levels(s);
  assert.equal(JSON.stringify(s), before);
  solo(s, at(10, 1));
  fresh(s);
  A.start(s, at(12), { kind: 'corsa', coop: true }, 'a');
  A.join(s, at(12, 0) + 500, {}, 'b');
  A.progress(s, s.gym.live.startedAt + 3000, { score: 10 }, 'a');
  const copy = JSON.parse(JSON.stringify(s.gym));
  assert.deepEqual(copy, s.gym);
});

test('passando dal server: gym.start e gym.session', async () => {
  const { Room, handleRoom, makeCode } = await import('../server/core.js');
  const { room, creds } = await Room.create(makeCode(), { name: 'Marco', tz: 'Europe/Rome' }, true);
  const r0 = await handleRoom(room, 'act', creds, { type: 'gym.start', args: { kind: 'boxe' } }, []);
  assert.equal(r0.body.result.ok, false, 'niente cucciolo, niente palestra');
  const h = hatched();
  h.players = room.state.players;
  for (const id in h.pet.bond) delete h.pet.bond[id];
  for (const id in h.players) h.pet.bond[id] = 20;
  h.t = room.now();
  h.pet.lastCareAt = h.t; h.pet.bornAt = h.t;
  room.data.state = h;
  const r1 = await handleRoom(room, 'act', creds, { type: 'gym.start', args: { kind: 'boxe' } }, []);
  assert.equal(r1.body.result.ok, true, r1.body.result.say);
  const r2 = await handleRoom(room, 'act', creds, { type: 'gym.progress', args: { score: 5 } }, []);
  assert.equal(r2.quiet, true);
});
