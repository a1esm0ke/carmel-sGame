// Il mini tutorial iniziale (tappa 28): chi lo vede, i passi, le Novità che sostituisce, chi aspetta chi.
// La parte con il DOM (luce, carta, Opzioni) si prova nel browser; qui la logica pura di js/ui/tutorial.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import '../js/features/index.js';
import * as G from '../js/features/guide.js';
import * as SH from '../js/features/shop.js';
import * as LV from '../js/features/levels.js';
import * as T from '../js/ui/tutorial.js';

const at = (h, d = 15, mo = 0) => new Date(2026, mo, d, h).getTime();
function egg(t = at(9), two = true) {
  const s = S.newGame(t, 5);
  S.addPlayer(s, t, 'a', 'Ale');
  if (two) S.addPlayer(s, t, 'b', 'Bea');
  s.tz = 'Europe/Rome';
  return s;
}
function hatched(t = at(9)) {
  const s = egg(t);
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  return s;
}
function plainWeek(s, from) {
  for (let d = 0; d < 400; d++) {
    const t = from + d * S.DAY;
    if (!SH.showcase(s, t).items.some(x => x.rarity === R.LEGENDARY)) return t;
  }
  throw new Error('nessuna settimana senza leggendario');
}
const ids = (steps) => steps.map(x => x.id);
const allText = (steps) => steps.map(x => `${x.title} ${x.text} ${x.sub || ''} ${x.go || ''}`).join(' ');

// ---------- chi lo vede ----------
test('chi lo vede: telefono nuovo e giocatore nuovo sì; i nidi che giocavano già solo la carta, una volta', () => {
  const now = at(12);
  // chi crea il nido, o chi entra dopo, da questo telefono
  assert.equal(T.modeFor({ rec: null, fresh: true, joinedAt: now - 5000, now }), 'full');
  // l'app si è chiusa prima che partisse: il segno { fresh } basta, anche il giorno dopo
  assert.equal(T.modeFor({ rec: { fresh: now - S.DAY }, fresh: false, joinedAt: now - S.DAY, now }), 'full');
  // un telefono che c'era già (la coppia gioca da giorni) non lo subisce: solo la carta "Vuoi un giro veloce?"
  assert.equal(T.modeFor({ rec: null, fresh: false, joinedAt: now - 9 * S.DAY, now }), 'offer');
  assert.equal(T.modeFor({ rec: null, fresh: false, joinedAt: now - 2 * S.HOUR, now }), 'offer');
  // chi rientra con la chiave su un telefono nuovo dopo giorni di gioco: anche lui solo la carta
  assert.equal(T.modeFor({ rec: null, fresh: true, joinedAt: now - T.NEW_PLAYER_MS - 1, now }), 'offer');
  // dati strani: mai il tutorial forzato
  assert.equal(T.modeFor({ rec: null, fresh: true, joinedAt: undefined, now }), 'offer');
  assert.equal(T.modeFor({ rec: null, fresh: true, joinedAt: now + 5 * S.DAY, now }), 'offer');
  // già visto, saltato o offerto su questo telefono: mai più da solo
  for (const how of ['end', 'skip', 'offer']) assert.equal(T.modeFor({ rec: { done: now - 1000, how }, fresh: true, joinedAt: now, now }), null, how);
});

test('il ricordo di questo telefono: una chiave per nido, e niente si rompe con dati strani', () => {
  assert.equal(T.recKey('ABC123'), 'nido.tutorial.ABC123');
  assert.notEqual(T.recKey('ABC123'), T.recKey('XYZ789'));
  for (const raw of [null, undefined, 3, 'ciao', [], {}, { done: 'ieri' }, { fresh: NaN }]) assert.equal(T.readRec(raw), null, JSON.stringify(raw));
  assert.deepEqual(T.readRec({ done: 5, how: 'skip' }), { done: 5, how: 'skip' });
  assert.deepEqual(T.readRec({ done: 5 }), { done: 5, how: '' });
  assert.deepEqual(T.readRec({ fresh: 7 }), { fresh: 7 });
  assert.equal(T.readRec({ done: 5, how: 'x'.repeat(200) }).how.length, 12);
});

// ---------- i passi ----------
test('i passi con l\'uovo: uovo, cure, Diario, livelli, in due, poi "Buon divertimento!"', () => {
  const s = egg();
  LV.ensure(s, at(9)); // un nido nuovo vero ha gli sblocchi (Room.upgrade sul server)
  const steps = T.stepsFor(s, 'a', { auto: true });
  assert.deepEqual(ids(steps), ['uovo', 'cure', 'diario', 'livelli', 'insieme', 'fine']);
  const by = Object.fromEntries(steps.map(x => [x.id, x]));
  assert.equal(by.uovo.target, 'egg');
  assert.match(by.uovo.text, /scald/);
  assert.match(by.uovo.text, /tutti e due/);
  for (const w of ['Cibo', 'Bagno', 'Gioca', 'Nanna']) assert.ok(by.cure.text.includes(w), w);
  assert.equal(by.cure.target, 'care');
  assert.equal(by.diario.target, 'diary');
  assert.match(by.diario.title, /Diario/);
  assert.match(by.livelli.text, /livell/);
  assert.match(by.livelli.text, /si aprono cose nuove/);
  assert.equal(by.livelli.target, null, 'con l\'uovo non c\'è ancora il distintivo del livello');
  // senza s.levels (nidi di prova costruiti a mano) si parla comunque dei livelli, senza promettere sblocchi
  const plain = T.stepsFor(egg(), 'a', {}).find(x => x.id === 'livelli');
  assert.match(plain.text, /livell/);
  assert.doesNotMatch(plain.text, /si aprono/);
  assert.equal(by.insieme.target, 'people');
  assert.match(by.insieme.text, /telefono/);
  assert.equal(by.fine.title, 'Buon divertimento!');
  assert.equal(by.fine.last, true);
  assert.equal(by.fine.go, 'Iniziamo!');
  assert.equal(T.stepsFor(s, 'a', {}).at(-1).go, 'Fatto', 'rivisto da Opzioni: niente "Iniziamo!"');
});

test('da soli: la luce va sul pulsante "invita", o il codice è in Opzioni', () => {
  const s = egg(at(9), false);
  const withChip = T.stepsFor(s, 'a', { invite: true }).find(x => x.id === 'insieme');
  assert.equal(withChip.target, 'invite');
  assert.match(withChip.text, /altra persona/);
  const noChip = T.stepsFor(s, 'a', {}).find(x => x.id === 'insieme');
  assert.equal(noChip.target, 'people');
  assert.match(noChip.text, /Opzioni/);
});

test('con il cucciolo: lui al posto dell\'uovo, il distintivo del livello, e le varianti (dorme, fuori, giardino)', () => {
  const t = at(10);
  const s = hatched(t);
  LV.ensure(s, t); // gli sblocchi attivi, come in un nido vero
  const steps = T.stepsFor(s, 'a', { badge: true });
  assert.deepEqual(ids(steps), ['lui', 'cure', 'diario', 'livelli', 'insieme', 'fine']);
  assert.equal(steps[0].target, 'pet');
  assert.match(steps[0].title, /Gnocco/);
  assert.match(steps[0].text, /Toccalo/);
  const lv = steps.find(x => x.id === 'livelli');
  assert.equal(lv.target, 'badge');
  assert.match(lv.text, /si aprono cose nuove/);
  assert.deepEqual(lv.guide, ['livello']);
  assert.doesNotMatch(steps.find(x => x.id === 'cure').text, /Quando nasce/);
  // senza distintivo visibile: carta al centro e la Novità del livello resta per dopo (indica il distintivo)
  const noBadge = T.stepsFor(s, 'a', {}).find(x => x.id === 'livelli');
  assert.equal(noBadge.target, null);
  assert.deepEqual(noBadge.guide, []);
  // un nido senza s.levels (prove vecchie): niente promesse di sblocchi
  const plain = T.stepsFor(hatched(t), 'a', { badge: true }).find(x => x.id === 'livelli');
  assert.doesNotMatch(plain.text, /si aprono/);
  // dorme
  s.pet.asleep = true;
  assert.match(T.stepsFor(s, 'a', {})[0].text, /dorme/);
  s.pet.asleep = false;
  // fuori (passeggiata o nonna): niente passo sul cucciolo, che non c'è
  s.pet.away = { kind: 'walk', from: t, until: t + S.HOUR };
  assert.deepEqual(ids(T.stepsFor(s, 'a', {})), ['cure', 'diario', 'livelli', 'insieme', 'fine']);
  s.pet.away = null;
  // il giardino (nessun cucciolo): i passi di base
  const d = hatched(t);
  d.phase = 'dead';
  assert.deepEqual(ids(T.stepsFor(d, 'a', {})), ['cure', 'diario', 'livelli', 'insieme', 'fine']);
  // chi non è nel nido: niente
  assert.deepEqual(T.stepsFor(s, 'zz', {}), []);
  assert.deepEqual(T.stepsFor(null, 'a', {}), []);
});

test('corto e gentile: da 4 a 6 carte, testi brevi, il cucciolo è "lo", giocatori neutri, nessun nome segreto', () => {
  const t = at(10);
  const p = hatched(t);
  LV.ensure(p, t);
  const cases = [T.stepsFor(egg(), 'a', { auto: true }), T.stepsFor(egg(at(9), false), 'a', { invite: true }), T.stepsFor(p, 'a', { badge: true }),
    T.stepsFor(Object.assign(hatched(t), { phase: 'dead' }), 'a', {})];
  for (const steps of cases) {
    assert.ok(steps.length >= 4 && steps.length <= 6, `${steps.length} carte`);
    assert.equal(steps.at(-1).id, 'fine');
    assert.equal(steps.filter(x => x.last).length, 1);
    for (const x of steps) {
      assert.ok(x.title && x.text, x.id);
      assert.ok(x.title.length <= 26, `${x.id}: titolo corto`);
      assert.ok(x.text.length <= 120, `${x.id}: "${x.text}" (${x.text.length})`);
      assert.ok(x.target === null || ['egg', 'pet', 'care', 'diary', 'badge', 'people', 'invite'].includes(x.target), x.id);
    }
    const all = allText(steps);
    assert.doesNotMatch(all, /carmel/i);
    // parole che darebbero un genere a chi gioca
    assert.doesNotMatch(all, /\b(pront[aoie]|benvenut[aoie]|ragazz[aoie]|fidanzat[aoie]|amic[ao]|moglie|marito|lei|stanc[ao])\b/i);
    // e il cucciolo resta maschile
    assert.doesNotMatch(all, /\b(toccala|scaldarla|la cucciola|crescete la)\b/i);
  }
});

// ---------- le Novità ----------
test('le prime Novità già spiegate non arrivano più: solo quelle dei passi mostrati', () => {
  const t = at(10);
  const s = hatched(t);
  const steps = T.stepsFor(s, 'a', { badge: true });
  assert.deepEqual(T.guideIdsFor(steps, new Set(['lui'])), [], 'saltato subito: le Novità restano');
  assert.deepEqual(T.guideIdsFor(steps, ['lui', 'cure']), ['feed', 'bath', 'play']);
  assert.deepEqual(T.guideIdsFor(steps, new Set(ids(steps))).sort(), ['bath', 'feed', 'livello', 'play']);
  for (const id of T.guideIdsFor(steps, new Set(ids(steps)))) {
    assert.ok(G.validId(id), id);
    assert.ok(G.FEATURE[id] && G.FEATURE[id].card, `${id} è una carta Novità`);
  }
  // con l'uovo il livello non si è visto sul distintivo: la sua Novità arriverà dopo
  assert.deepEqual(T.guideIdsFor(T.stepsFor(egg(), 'a', {}), new Set(['uovo', 'cure', 'diario', 'livelli', 'insieme', 'fine'])).sort(), ['bath', 'feed', 'play']);
});

test('con le regole della guida: dopo il tutorial la prima Novità non è più "dagli da mangiare"', () => {
  const s0 = hatched(at(10));
  const t = plainWeek(s0, at(10) + S.HOUR);
  const s = hatched(t);
  const first = G.pickCard(s, t, 'a');
  assert.equal(first && first.id, 'feed', 'senza tutorial la prima carta è il cibo');
  const steps = T.stepsFor(s, 'a', { badge: true });
  for (const id of T.guideIdsFor(steps, new Set(ids(steps)))) G.markSeen(s, t, 'a', id, true); // come l'azione guide.seen { ids, card: true }
  assert.equal(G.pickCard(s, t, 'a'), null, 'vale come carta: la prossima aspetta la pausa');
  const later = G.pickCard(s, t + G.GAP + 1, 'a');
  assert.ok(!later || !['feed', 'bath', 'play', 'livello'].includes(later.id), later && later.id);
  // l'altro giocatore ha il suo tutorial, sul suo telefono: le sue Novità non cambiano
  assert.equal(G.pickCard(s, t, 'b').id, 'feed');
});

// ---------- chi aspetta chi ----------
test('Novità e feste degli sblocchi aspettano: mai mentre c\'è il tutorial', () => {
  const r = 100000;
  const idle = { open: false, offer: false, pending: null, ranAt: 0 };
  assert.equal(T.busyFor(idle, 'guide', r), false);
  assert.equal(T.busyFor(idle, undefined, r), false);
  for (const who of ['guide', undefined]) {
    assert.equal(T.busyFor({ ...idle, open: true }, who, r), true, 'tutorial aperto');
    assert.equal(T.busyFor({ ...idle, offer: true }, who, r), true, 'carta "giro veloce" sullo schermo');
    assert.equal(T.busyFor({ ...idle, pending: 'full' }, who, r), true, 'sta per partire');
    assert.equal(T.busyFor({ ...idle, ranAt: r - 1000 }, who, r), true, 'appena chiuso');
  }
  // la carta in attesa lascia passare la festa (che viene prima), ma non una Novità (una carta per apertura)
  assert.equal(T.busyFor({ ...idle, pending: 'offer' }, undefined, r), false);
  assert.equal(T.busyFor({ ...idle, pending: 'offer' }, 'guide', r), true);
  // dopo: la festa quasi subito, la Novità più tardi
  assert.equal(T.busyFor({ ...idle, ranAt: r - T.AFTER_PAUSE - 1 }, undefined, r), false);
  assert.equal(T.busyFor({ ...idle, ranAt: r - T.AFTER_PAUSE - 1 }, 'guide', r), true);
  assert.equal(T.busyFor({ ...idle, ranAt: r - T.GUIDE_PAUSE - 1 }, 'guide', r), false);
  assert.equal(T.busyFor(null, 'guide', r), false);
});

// ---------- al suo posto ----------
test('registrato, precaricato, in Opzioni; nessun ciclo suo e "riduci movimento" rispettato', () => {
  const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  const src = read('js/ui/tutorial.js');
  assert.match(read('js/ui/index.js'), /import tutorial from '\.\/tutorial\.js'/);
  assert.match(read('js/ui/index.js'), /levels, tutorial\]/);
  assert.match(read('index.html'), /<link rel="modulepreload" href="js\/ui\/tutorial\.js">/);
  // le Novità e le feste degli sblocchi chiedono al tutorial prima di farsi vedere
  assert.match(read('js/ui/guide.js'), /ui\.tutorialBusy\('guide'\)/);
  assert.match(read('js/ui/levels.js'), /ui\.tutorialBusy\(\)/);
  // batteria: niente cicli suoi (segue il bersaglio dal ciclo della stanza)
  assert.doesNotMatch(src, /setInterval|requestAnimationFrame/);
  assert.match(src, /prefers-reduced-motion: reduce/);
  assert.match(src, /Rivedi il tutorial/);
  assert.match(src, />Salta</);
  assert.match(src, /Vuoi un giro veloce\?/);
  assert.doesNotMatch(src, /carmel/i);
  // classi solo con il prefisso tu- (o i pulsanti dell'app): una classe generica prende le regole di altri
  // (es. .done è il pulsante "Fatto" della stanza, posizionato in basso a destra)
  const classes = new Set();
  for (const m of src.matchAll(/class="([^"]*)"/g)) for (const q of m[1].includes('${') ? m[1].matchAll(/'([^']*)'/g) : [[null, m[1]]]) q[1].split(/\s+/).filter(Boolean).forEach(c => classes.add(c));
  for (const m of src.matchAll(/classList\.(?:add|remove|toggle)\('([^']+)'/g)) classes.add(m[1]);
  for (const m of src.matchAll(/className = '([^']+)'/g)) m[1].split(/\s+/).forEach(c => classes.add(c));
  assert.ok(classes.size >= 10, [...classes].join(' '));
  for (const c of classes) assert.ok(/^tu-/.test(c) || ['btn', 'alt', 'muted', 'row'].includes(c), `classe "${c}"`); // le ultime: pulsanti e testo di Opzioni
});
