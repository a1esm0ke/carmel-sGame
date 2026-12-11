// Tappa 16: il disegno cresce con l'età, e il metro ricorda quando ha raggiunto ogni età.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import * as A from '../js/art.js';
import life, * as LF from '../js/features/life.js';

const T0 = new Date(2027, 0, 4, 9, 0).getTime();

test('ogni età ha il suo disegno: ciuccio, biberon e sonaglino da neonato, ciuffo da adolescente', () => {
  for (const sp of Object.keys(S.SPECIES)) {
    const n = A.petMarkup(sp, 'happy', { age: 'neonato' });
    const c = A.petMarkup(sp, 'happy', { age: 'cucciolo' });
    const a = A.petMarkup(sp, 'happy', { age: 'adulto' });
    assert.ok(n.includes('class="sonaglino"'), sp + ': il sonaglino quando è felice');
    assert.ok(A.petMarkup(sp, 'sleep', { age: 'neonato' }).includes('class="ciuccio"'), sp + ': il ciuccio quando dorme');
    assert.ok(A.petMarkup(sp, 'hungry', { age: 'neonato' }).includes('class="biberon"'), sp + ': il biberon quando ha fame');
    assert.ok(!c.includes('sonaglino') && !a.includes('sonaglino') && !A.petMarkup(sp, 'sleep', { age: 'cucciolo' }).includes('ciuccio'));
    assert.ok(n.includes('scale(0.58)'), sp + ': orecchie e code piccoline');
    assert.equal(A.petMarkup(sp, 'happy'), a, sp + ': senza età resta com\'era');
    assert.ok(!/NaN|undefined/.test(n + c + a + A.petMarkup(sp, 'sad', { age: 'adolescente' })));
  }
  assert.ok(A.petMarkup('briciola', 'neutral', { age: 'adolescente' }).length > A.petMarkup('briciola', 'neutral').length, 'il ciuffo');
  assert.equal(A.ageKey('Neonato'), 'neonato');
  assert.equal(A.ageKey('Ragazzino'), 'adulto');
  assert.equal(A.ageKey(null), 'adulto');
});

test('il metro segna quando arriva ogni età, e ricomincia con un cucciolo nuovo', () => {
  const s = S.newGame(T0, 3);
  S.addPlayer(s, T0, 'a', 'Ale');
  S.addPlayer(s, T0, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  let t = T0;
  for (let h = 0; h < 5 * 24; h += 3) {
    t += 3 * S.HOUR;
    S.advance(s, t);
    Object.assign(s.pet, { full: 80, clean: 80, mood: 75, health: 95, energy: 80, sick: false, poops: [], lonely: 0, flags: {} });
    S.care(s, t, 'a', 0);
  }
  const at = LF.growthOf(s);
  assert.equal(at.neonato, s.pet.bornAt);
  assert.ok(at.cucciolo && at.cucciolo - s.pet.bornAt <= 3 * S.DAY + 1, 'cucciolo al terzo giorno');
  assert.ok(!at.adolescente);
  // diventa adolescente
  LF.gain(s, t, LF.xpFor(8), 'a', true);
  s.pet.bornAt -= 20 * S.DAY;
  s.life.grow.born = s.pet.bornAt;
  LF.markGrowth(s, t);
  assert.equal(LF.growthOf(s).adolescente, t);
  // un cucciolo nuovo: il metro ricomincia
  s.pet.bornAt = t;
  assert.deepEqual(Object.keys(LF.growthOf(s)), ['neonato']);
  LF.markGrowth(s, t);
  assert.equal(s.life.grow.born, t);
  assert.ok(life);
});

test('la foto ricorda l\'età che aveva', async () => {
  const s = S.newGame(T0, 3);
  S.addPlayer(s, T0, 'a', 'Ale');
  S.addPlayer(s, T0, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, T0, 1000, 'a'); S.warmEgg(s, T0, 1000, 'b'); }
  S.hatch(s, T0, 'Gnocco', 'a');
  const t = T0 + S.HOUR;
  S.advance(s, t);
  const ph = (await import('../js/features/photos.js')).default;
  const r = ph.actions.take(s, t, { expr: 'happy' }, 'a');
  assert.notEqual(r.ok, false);
  const all = (s.photos && (s.photos.list || s.photos.items)) || [];
  const last = Array.isArray(all) ? all[all.length - 1] : null;
  assert.ok(last, 'la foto c\'è');
  assert.equal(last.age, 'neonato');
});
