// La storia a capitoli (tappa 24): sblocco settimanale, attesa senza punizioni, passi di tutti e due,
// premio una volta sola, carte a tutti e due, determinismo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import { QUIET as LIFE_QUIET } from '../js/features/life.js';
import story, * as ST from '../js/features/story.js';
import * as CL from '../js/features/collection.js';
import * as R from '../js/rarity.js';
import { Room, QUIET } from '../server/core.js';

const A = story.actions;
// mezzogiorno a Roma
const at = (y, mo, d, h = 11) => Date.UTC(y, mo - 1, d, h);
const T0 = at(2026, 1, 10);
const day = (n, h = 11) => T0 + n * S.DAY + (h - 11) * S.HOUR;
function nest(t = T0, two = true) {
  const s = S.newGame(t, 5);
  s.tz = 'Europe/Rome';
  S.addPlayer(s, t, 'a', 'Ale');
  if (two) S.addPlayer(s, t, 'b', 'Sam');
  for (let i = 0; i < 40; i++) { S.warmEgg(s, t, 1000, 'a'); if (two) S.warmEgg(s, t, 1000, 'b'); }
  s.egg.ready = true; // da soli l'uovo non si schiude da sé: qui basta che sia pronto
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
// un'azione riuscita del gioco, come la vede il gancio del server
const act = (s, t, type, r, by) => story.onAction(s, t, type, { ok: true, say: '', anim: 'happy', ...r }, by);

// Per ogni capitolo, tre azioni vere (tipo e risultato) che fanno i tre passi.
const PLAY = {
  1: [['pet', { anim: 'love' }], ['feed', {}], ['play', {}]],
  2: [['walk.start', { dest: 'parco' }], ['hide.result', {}], ['tricks.try', {}]],
  3: [['walk.start', { dest: 'lago' }], ['bubbles.play', {}], ['bath', {}]],
  4: [['walk.start', { dest: 'panetteria' }], ['cook.make', {}], ['cook.make', { together: true }]],
  5: [['walk.start', { dest: 'mercato' }], ['garden.plant', {}], ['garden.water', {}]],
  6: [['walk.start', { dest: 'collina' }], ['yard.push', {}], ['toss', {}]],
  7: [['xylo.play', { count: 6 }], ['note', {}], ['lights', {}]],
  8: [['duo.answer', { both: false }], ['yard.dig', {}], ['photos.take', {}]],
};
// fa il capitolo n: i passi a turno (a, b, a), oppure tutti da `only`
function playChapter(s, t, n, only) {
  PLAY[n].forEach(([type, r], i) => {
    if (type === 'lights') { s.pet.asleep = true; s.pet.sleptAt = t; }
    act(s, t, type, r, only || (i % 2 ? 'b' : 'a'));
  });
}
const tick = (s, t) => story.tick(s, t, 1 / 60);

test('il modulo si registra: azioni senza esperienza, solo "read" è quiet per il server', () => {
  assert.ok(FEATURES.includes(story));
  assert.deepEqual(story.noXp, ['read', 'claim']);
  for (const a of ['read', 'claim']) assert.ok(LIFE_QUIET.has(`story.${a}`), a);
  assert.ok(QUIET.has('story.read'));
  assert.ok(!QUIET.has('story.claim'), 'il premio si salva subito e avvisa l\'altro');
});

test('otto capitoli: titolo, luogo, 3–5 pagine, 3 passi con etichetta e suggerimento, una carta ciascuno', () => {
  assert.equal(ST.CHAPTERS.length, 8);
  const ids = new Set();
  ST.CHAPTERS.forEach((ch, i) => {
    assert.equal(ch.n, i + 1);
    assert.ok(ch.id && !ids.has(ch.id)); ids.add(ch.id);
    assert.ok(ch.title && ch.place);
    assert.ok(ch.pages.length >= 3 && ch.pages.length <= 5, `${ch.id}: pagine`);
    for (const p of ch.pages) assert.ok(p.length > 20 && p.length < 260, `${ch.id}: pagina troppo lunga o vuota`);
    assert.equal(ch.steps.length, 3);
    assert.equal(new Set(ch.steps.map(x => x.id)).size, 3);
    for (const st of ch.steps) assert.ok(st.label && st.hint && typeof st.match === 'function', `${ch.id}.${st.id}`);
    assert.equal(ch.cardId, `storia:${ch.n}`);
    const card = CL.cardById(ch.cardId);
    assert.ok(card, ch.cardId);
    assert.equal(card.label, ch.title);
  });
  const all = JSON.stringify(ST.CHAPTERS.map(c => [c.title, c.place, c.pages, c.steps.map(x => [x.label, x.hint, x.soloLabel, x.soloHint])]));
  assert.ok(!/carmela/i.test(all), 'niente persone vere');
  assert.ok(!/\{(?!pet\}|a\}|b\}|noi\})/.test(all), 'solo i segnaposto noti');
});

test('le 8 carte della storia: set "storia", mai dalle bustine né dalla polvere, rarità crescente fino al leggendario', () => {
  const cards = CL.cardList().filter(c => c.set === 'storia');
  assert.deepEqual(cards.map(c => c.id), ST.CHAPTERS.map(c => `storia:${c.n}`));
  assert.ok(CL.SETS.some(x => x.id === 'storia'));
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    assert.equal(c.noPack, true);
    assert.equal(c.chapter, i + 1);
    assert.ok(R.rank(c.rarity) >= R.rank('raro'));
    if (i) assert.ok(R.rank(c.rarity) >= R.rank(cards[i - 1].rarity), 'rarità crescente');
    assert.ok(c.blurb && c.blurb.length > 10);
  }
  assert.equal(cards[7].rarity, R.LEGENDARY);
  const s = nest();
  for (const c of cards) {
    assert.equal(CL.packable(s, c), false);
    assert.equal(CL.craftable(s, c.id), false);
    assert.equal(CL.craftCheck(s, 'a', c.id).ok, false);
  }
  assert.ok(!CL.packPool(s).some(c => c.set === 'storia'));
  for (let i = 0; i < 60; i++) assert.ok(!CL.rollPack(s).some(id => id.startsWith('storia:')));
});

test('inizio: niente storia finché c\'è solo l\'uovo, poi comincia alla nascita', () => {
  const s = S.newGame(T0, 5);
  s.tz = 'Europe/Rome';
  S.addPlayer(s, T0, 'a', 'Ale');
  assert.equal(ST.current(s, T0), null);
  assert.equal(ST.chapterState(s, T0, 1).locked, true);
  assert.equal(ST.chapterState(s, T0, 1).unlockAt, null);
  assert.deepEqual(ST.unseenFor(s, 'a'), []);
  tick(s, T0);
  assert.equal(s.story, undefined);
  assert.equal(act(s, T0, 'pet', { anim: 'love' }, 'a'), undefined);
  assert.equal(s.story, undefined);
  for (let i = 0; i < 40; i++) S.warmEgg(s, T0, 1000, 'a');
  s.egg.ready = true;
  S.hatch(s, T0, 'Gnocco', 'a');
  assert.equal(s.story.day, '2026-01-10');
  assert.equal(s.story.startedAt, T0);
  assert.equal(s.story.chapter, 1);
  assert.equal(ST.current(s, T0).n, 1);
  assert.deepEqual(ST.unseenFor(s, 'a'), [{ n: 1, kind: 'nuovo' }]);
});

test('nido di prima (cucciolo già nato, niente s.story): il primo capitolo è aperto e il server lo crea al primo giro', () => {
  const s = nest();
  delete s.story;
  const t = day(30);
  assert.equal(ST.current(s, t).n, 1);
  assert.equal(ST.chapterState(s, t, 1).locked, false);
  assert.equal(ST.chapterState(s, t, 2).locked, true);
  tick(s, t);
  assert.equal(s.story.day, S.dateKey(t, s.tz), 'si conta da oggi, non dalla nascita');
});

test('sblocco settimanale: il capitolo 2 si apre a mezzanotte del settimo giorno, anche se il primo è finito subito', () => {
  const s = nest();
  playChapter(s, T0, 1);
  assert.equal(ST.chapterState(s, T0, 1).complete, true);
  const c2 = ST.chapterState(s, T0, 2);
  assert.equal(c2.locked, true);
  assert.equal(c2.needs, null, 'il primo è finito: si aspetta solo la data');
  assert.equal(c2.days, 7);
  assert.equal(c2.unlockDay, '2026-01-17');
  assert.equal(S.dateKey(c2.unlockAt, s.tz), '2026-01-17');
  assert.equal(S.dateKey(c2.unlockAt - S.MIN, s.tz), '2026-01-16');
  assert.equal(S.hourOf(c2.unlockAt, s.tz), 0);
  // i passi del capitolo chiuso non contano
  act(s, day(2), 'walk.start', { dest: 'parco' }, 'a');
  assert.equal(s.story.steps[2], undefined);
  assert.equal(ST.chapterState(s, day(6, 22), 2).locked, true);
  assert.equal(ST.chapterState(s, day(6, 22), 2).days, 1);
  assert.equal(ST.chapterState(s, c2.unlockAt, 2).locked, false);
  tick(s, c2.unlockAt);
  assert.equal(s.story.chapter, 2);
  assert.equal(ST.current(s, c2.unlockAt).n, 1, 'prima il premio da ritirare');
  assert.ok(A.claim(s, c2.unlockAt, { n: 1 }, 'a').ok);
  assert.equal(ST.current(s, c2.unlockAt).n, 2);
});

test('il capitolo dopo aspetta che finiate quello prima ("finite prima il capitolo 1")', () => {
  const s = nest();
  const t = day(8);
  tick(s, t);
  assert.equal(s.story.chapter, 1);
  const c2 = ST.chapterState(s, t, 2);
  assert.equal(c2.locked, true);
  assert.equal(c2.needs, 1);
  assert.equal(c2.days, 0);
  playChapter(s, t, 1);
  assert.equal(s.story.chapter, 2, 'appena finito il primo, il secondo (già nella sua settimana) si apre');
  assert.equal(ST.chapterState(s, t, 2).locked, false);
  assert.equal(ST.chapterState(s, t, 3).locked, true);
});

test('niente punizioni: tre settimane senza giocare, il capitolo vi aspetta com\'era', () => {
  const s = nest();
  playChapter(s, T0, 1);
  A.claim(s, T0, { n: 1 }, 'a');
  tick(s, day(7));
  act(s, day(7), 'walk.start', { dest: 'parco' }, 'a');
  const coins = s.coins, before = JSON.stringify(s.story);
  for (let d = 8; d <= 28; d++) tick(s, day(d));
  assert.equal(s.coins, coins);
  assert.equal(s.story.chapter, 2);
  assert.equal(JSON.stringify(s.story), before);
  const c2 = ST.chapterState(s, day(28), 2);
  assert.equal(c2.locked, false);
  assert.equal(c2.steps.find(x => x.id === 'parco').done, true);
  // finito il secondo dopo un mese, il terzo si apre subito (la sua settimana è passata da un pezzo)
  act(s, day(28), 'hide.result', {}, 'b');
  act(s, day(28), 'tricks.try', {}, 'a');
  assert.equal(ST.chapterState(s, day(28), 2).complete, true);
  assert.equal(s.story.chapter, 3);
  assert.equal(ST.chapterState(s, day(28), 4).locked, true, 'uno alla volta');
});

test('servono tutti e due: se uno fa i tre passi, basta che l\'altro ne rifaccia uno qualsiasi', () => {
  const s = nest();
  playChapter(s, T0, 1, 'a');
  let c = ST.chapterState(s, T0, 1);
  assert.ok(c.steps.every(x => x.done && x.by === 'a'));
  assert.equal(c.complete, false);
  assert.deepEqual(c.missing, ['b']);
  assert.equal(s.story.chapter, 1);
  act(s, T0, 'feed', {}, 'b');
  c = ST.chapterState(s, T0, 1);
  assert.equal(c.complete, true);
  assert.deepEqual(c.missing, []);
  assert.deepEqual(c.steps.find(x => x.id === 'pappa').with, ['b']);
  assert.ok(s.log.some(e => e.kind === 'story' && /mappa strappata/.test(e.text)));
});

test('da soli nel nido basta uno; i passi "in due" hanno la loro versione', () => {
  const s = nest(T0, false);
  const c0 = ST.chapterState(s, T0, 4);
  assert.equal(c0.steps[2].label, 'Un\'altra ricetta');
  assert.equal(c0.steps[2].together, false);
  playChapter(s, T0, 1, 'a');
  assert.equal(ST.chapterState(s, T0, 1).complete, true);
  assert.ok(A.claim(s, T0, { n: 1 }, 'a').ok);
  // capitoli 4 e 6 da soli: due ricette qualsiasi, la palla normale al posto del lancio
  s.story.chapter = 3; s.story.done[2] = { at: T0, claimedAt: T0 }; s.story.done[3] = { at: T0, claimedAt: T0 };
  const t = day(21);
  tick(s, t);
  assert.equal(s.story.chapter, 4);
  act(s, t, 'walk.start', { dest: 'panetteria' }, 'a');
  act(s, t, 'cook.make', {}, 'a');
  assert.equal(ST.chapterState(s, t, 4).steps[2].done, false, 'un\'azione, un passo nuovo');
  act(s, t, 'cook.bake', {}, 'a');
  assert.equal(ST.chapterState(s, t, 4).complete, true);
});

test('i passi "insieme": cucinare a quattro mani, annaffiare lo stesso giorno, l\'altalena e la domanda in due', () => {
  const s = nest();
  for (let n = 1; n <= 3; n++) s.story.done[n] = { at: T0, claimedAt: T0 };
  s.story.chapter = 3;
  let t = day(21);
  tick(s, t);
  assert.equal(s.story.chapter, 4);
  assert.equal(ST.chapterState(s, t, 4).steps[2].together, true);
  act(s, t, 'cook.make', {}, 'a');
  act(s, t, 'cook.make', {}, 'a');
  assert.equal(ST.chapterState(s, t, 4).steps[2].done, false, 'da soli non è a quattro mani');
  act(s, t, 'cook.make', { together: true }, 'b');
  let st = ST.chapterState(s, t, 4).steps[2];
  assert.deepEqual([st.done, st.by, st.with], [true, 'b', ['a']]);
  act(s, t, 'walk.start', { dest: 'panetteria' }, 'a');
  assert.equal(ST.chapterState(s, t, 4).complete, true);

  t = day(28);
  tick(s, t);
  s.garden = { wday: { b: S.dateKey(t, s.tz) } };
  act(s, t, 'garden.water', { both: true }, 'a');
  st = ST.chapterState(s, t, 5).steps[2];
  assert.deepEqual([st.by, st.with], ['a', ['b']]);
  act(s, t, 'garden.plant', {}, 'a');
  act(s, t, 'walk.start', { dest: 'mercato' }, 'a');
  assert.equal(ST.chapterState(s, t, 5).complete, true, 'b ha contribuito annaffiando lo stesso giorno');

  t = day(35);
  tick(s, t);
  act(s, t, 'yard.push', { duo: false }, 'a');
  act(s, t, 'yard.push', { duo: true }, 'b');
  st = ST.chapterState(s, t, 6).steps[1];
  assert.deepEqual([st.by, st.with], ['a', ['b']]);
  act(s, t, 'play', {}, 'a');
  assert.equal(ST.chapterState(s, t, 6).steps[2].done, false, 'in due serve il lancio sul telefono dell\'altro');
  act(s, t, 'toss', {}, 'a');
  act(s, t, 'walk.start', { dest: 'collina' }, 'a');
  assert.equal(ST.chapterState(s, t, 6).complete, true);

  // la nanna conta solo se si addormenta adesso
  t = day(42);
  tick(s, t);
  s.pet.asleep = true; s.pet.sleptAt = t - S.HOUR;
  act(s, t, 'lights', {}, 'a');
  assert.equal(ST.chapterState(s, t, 7).steps[2].done, false);
  act(s, t, 'xylo.play', { count: 2 }, 'a');
  assert.equal(ST.chapterState(s, t, 7).steps[0].done, false, 'due note non sono una ninna nanna');
  act(s, t, 'xylo.play', { count: 2, melody: true }, 'a');
  assert.equal(ST.chapterState(s, t, 7).steps[0].done, true);
});

test('il premio: una volta sola, zampette, la carta a tutti e due, la prima volta nell\'album, la festa per l\'altro', () => {
  const s = nest();
  assert.equal(A.claim(s, T0, { n: 1 }, 'a').ok, false, 'non ancora finito');
  assert.equal(A.claim(s, T0, { n: 2 }, 'a').ok, false, 'non ancora aperto');
  assert.equal(A.claim(s, T0, { n: 9 }, 'a').ok, false);
  assert.equal(A.claim(s, T0, {}, 'a').ok, false);
  assert.equal(A.claim(s, T0, { n: 1 }, 'intruso').ok, false);
  playChapter(s, T0, 1);
  assert.deepEqual(ST.unseenFor(s, 'a'), [{ n: 1, kind: 'nuovo' }, { n: 1, kind: 'premio' }]);
  const coins = s.coins;
  const r = A.claim(s, T0, { n: 1 }, 'a');
  assert.equal(r.ok, true);
  assert.equal(r.coins, ST.COINS[0]);
  assert.equal(r.card, 'storia:1');
  assert.deepEqual(r.pids, ['a', 'b']);
  assert.equal(s.coins, coins + ST.COINS[0]);
  assert.equal(CL.countIn(s, 'a', 'storia:1'), 1);
  assert.equal(CL.countIn(s, 'b', 'storia:1'), 1);
  assert.ok(s.firsts['story.1']);
  assert.ok(s.collection.log.some(e => e.kind === 'storia' && e.cards[0] === 'storia:1'));
  assert.ok(!CL.unseen(s, 'b').some(e => e.cards.includes('storia:1')), 'la festa la fa la mappa, non le carte');
  const again = A.claim(s, T0 + S.MIN, { n: 1 }, 'b');
  assert.equal(again.ok, false);
  assert.equal(s.coins, coins + ST.COINS[0]);
  assert.equal(CL.countIn(s, 'b', 'storia:1'), 1);
  const c = ST.chapterState(s, T0, 1);
  assert.deepEqual([c.claimed, c.claimedBy, c.claimedAt], [true, 'a', T0]);
  // chi ha ritirato ha già visto tutto; l'altro ha la festa (e il capitolo da leggere)
  assert.deepEqual(ST.unseenFor(s, 'a'), []);
  assert.deepEqual(ST.unseenFor(s, 'b'), [{ n: 1, kind: 'nuovo' }, { n: 1, kind: 'festa' }]);
  assert.equal(A.read(s, T0, { n: 1 }, 'b').ok, true);
  assert.deepEqual(ST.unseenFor(s, 'b'), []);
  // la carta della storia non si regala se è l'unica copia
  assert.equal(CL.giftCheck(s, 'a', 'storia:1').ok, false);
  // la notifica all'altro
  const msgs = story.notify(s, { type: 'story.claim', by: 'a', result: r }, ['b']);
  assert.equal(msgs.length, 1);
  assert.equal(msgs[0].pid, 'b');
  assert.match(msgs[0].body, /Ale/);
  assert.deepEqual(story.notify(s, { type: 'story.read', by: 'a', result: { ok: true } }, ['b']), []);
});

test('leggere: solo i capitoli aperti; segna il pallino', () => {
  const s = nest();
  assert.equal(A.read(s, T0, { n: 2 }, 'a').ok, false);
  assert.equal(A.read(s, T0, { n: 'x' }, 'a').ok, false);
  assert.equal(A.read(s, T0, { n: 1 }, 'zz').ok, false);
  assert.equal(A.read(s, T0, { n: 1 }, 'a').ok, true);
  assert.deepEqual(ST.unseenFor(s, 'a'), []);
  assert.deepEqual(ST.unseenFor(s, 'b'), [{ n: 1, kind: 'nuovo' }]);
});

test('chi arriva dopo riceve anche lui le carte dei capitoli già ritirati', () => {
  const s = nest(T0, false);
  playChapter(s, T0, 1, 'a');
  A.claim(s, T0, { n: 1 }, 'a');
  S.addPlayer(s, day(1), 'b', 'Sam');
  tick(s, day(1));
  assert.equal(CL.countIn(s, 'b', 'storia:1'), 1);
  tick(s, day(1) + S.MIN);
  assert.equal(CL.countIn(s, 'b', 'storia:1'), 1, 'una copia sola');
  assert.equal(s.collection.log.filter(e => e.kind === 'storia').length, 2);
});

test('i testi usano i nomi veri del nido', () => {
  const s = nest();
  const pages = ST.pagesOf(s, 1);
  assert.equal(pages.length, ST.CHAPTERS[0].pages.length);
  assert.ok(pages.some(p => p.includes('Gnocco')));
  assert.ok(pages.some(p => p.includes('Ale e Sam')));
  assert.ok(!pages.join('').includes('{'));
  const solo = nest(T0, false);
  assert.ok(ST.pagesOf(solo, 8).some(p => p.includes('ci sono Ale,')));
  assert.equal(ST.fill(s, '{a}/{b}/{noi}/{pet}'), 'Ale/Sam/Ale e Sam/Gnocco');
});

test('tutta la storia in otto settimane: 8 premi, 245 zampette, la carta leggendaria a tutti e due', () => {
  const s = nest();
  let coins = 0;
  for (let n = 1; n <= 8; n++) {
    const t = day(7 * (n - 1));
    tick(s, t);
    assert.equal(s.story.chapter, n);
    assert.equal(ST.current(s, t).n, n);
    playChapter(s, t, n);
    assert.equal(ST.chapterState(s, t, n).complete, true, `capitolo ${n}`);
    const r = A.claim(s, t, { n }, n % 2 ? 'a' : 'b');
    assert.ok(r.ok, `premio ${n}`);
    coins += r.coins;
    assert.equal(r.finale, n === 8);
  }
  assert.equal(coins, 245);
  assert.equal(ST.COINS.reduce((x, y) => x + y, 0), 245);
  assert.ok(ST.finished(s));
  for (const p of ['a', 'b']) for (let n = 1; n <= 8; n++) assert.equal(CL.countIn(s, p, `storia:${n}`), 1);
  assert.equal(CL.progress(s, 'a').bySet.storia.have, 8);
  const t = day(70);
  tick(s, t);
  assert.equal(ST.current(s, t).n, 8);
  assert.equal(ST.chapterState(s, t, 8).claimed, true);
  act(s, t, 'photos.take', {}, 'a');
  assert.ok(!s.story.steps[9]);
});

test('determinismo: stesse azioni, stesso stato; le funzioni per l\'interfaccia non toccano lo stato', () => {
  const run = () => {
    const s = nest();
    for (let n = 1; n <= 3; n++) {
      const t = day(7 * (n - 1) + 1);
      tick(s, t);
      playChapter(s, t, n);
      A.claim(s, t, { n }, 'b');
      A.read(s, t, { n }, 'a');
    }
    return s;
  };
  const x = run(), y = run();
  assert.equal(JSON.stringify(x), JSON.stringify(y));
  const before = JSON.stringify(x);
  const t = day(40);
  ST.chapters(x, t); ST.current(x, t); ST.unseenFor(x, 'a'); ST.storyOf(x); ST.pagesOf(x, 2);
  for (let n = 0; n <= 9; n++) ST.chapterState(x, t, n);
  assert.equal(JSON.stringify(x), before);
  assert.equal(ST.chapterState(x, t, 0), null);
  assert.equal(ST.chapterState(x, t, 9), null);
});

test('stato rovinato o vecchio: niente errori, si ripara', () => {
  const s = nest();
  s.story = { day: '2026-01-10', chapter: 'boh', done: null, steps: 5 };
  assert.equal(ST.current(s, T0).n, 1);
  assert.deepEqual(ST.unseenFor(s, 'a'), [{ n: 1, kind: 'nuovo' }]);
  tick(s, T0);
  assert.equal(s.story.chapter, 1);
  playChapter(s, T0, 1);
  assert.equal(ST.chapterState(s, T0, 1).complete, true);
  s.story = 'rotto';
  assert.equal(ST.storyOf(s).started, false);
  tick(s, T0);
  assert.equal(typeof s.story, 'object');
  assert.equal(s.story.chapter, 1);
});

test('dal server: le azioni vere del gioco fanno i passi (gancio dopo l\'azione)', async () => {
  const s = nest();
  const room = new Room({ code: 'STORIA', state: s, secrets: {}, subs: {}, devOffset: T0 - Date.now() });
  assert.ok(room.act('a', 'pet', {}).result.ok);
  assert.ok(room.act('b', 'feed', { food: 'mela' }).result.ok);
  assert.ok(room.act('a', 'play', {}).result.ok);
  const c = ST.chapterState(s, room.now(), 1);
  assert.deepEqual(c.steps.map(x => x.by), ['a', 'b', 'a']);
  assert.equal(c.complete, true);
  const out = room.act('b', 'story.claim', { n: 1 });
  assert.equal(out.result.ok, true);
  assert.equal(out.event.type, 'story.claim');
  assert.deepEqual(out.event.args, { n: 1 });
  assert.equal(room.eventAlerts(out.event, []).filter(m => m.tag === 'story').length, 1);
  assert.equal(room.act('a', 'story.read', { n: 1 }).result.ok, true);
  // una settimana dopo (la storia comincia una settimana prima, il cucciolo resta com'è): il capitolo 2 con le azioni vere
  s.story.day = '2026-01-03';
  s.pet.energy = 90; s.pet.full = 90;
  assert.ok(room.act('a', 'tricks.try', { trick: 'seduto', gesture: 'down' }).result.ok);
  assert.ok(room.act('b', 'hide.result', { mode: 'seek', tries: 2 }).result.ok);
  assert.ok(room.act('a', 'walk.start', { dest: 'parco' }).result.ok);
  const c2 = ST.chapterState(s, room.now(), 2);
  assert.deepEqual(c2.steps.map(x => x.by), ['a', 'b', 'a']);
  assert.equal(c2.complete, true);
});
