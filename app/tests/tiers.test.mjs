// I tocchi grafici delle specie più rare (epico e rarissimo): ci sono dove devono, spariscono con plain,
// cambiano con l'umore, e le uova speciali si disegnano bene.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIES } from '../js/sim.js';
import * as A from '../js/art.js';

const ids = Object.keys(SPECIES);
const of = (r) => ids.filter(id => SPECIES[id].rarity === r);
const EXPRS = ['neutral', 'happy', 'love', 'sad', 'sick', 'sleep', 'angry', 'eat'];
const clean = (svg) => !/NaN|undefined|null|Infinity/.test(svg);

test('le specie epiche e rarissime ci sono (Tic, Volt, Solid; Rocco, Stellino)', () => {
  assert.deepEqual(of('epico').sort(), ['tic', 'volt', 'zigzag']);
  assert.deepEqual(of('rarissimo').sort(), ['rocco', 'stellino']);
  for (const id of of('epico')) assert.equal(A.tierOf(id), 'epic');
  for (const id of of('rarissimo')) assert.equal(A.tierOf(id), 'myth');
});

test('epico e rarissimo hanno il loro livello, le altre no', () => {
  for (const id of ids) {
    const t = A.tierOf(id);
    for (const e of EXPRS) for (const age of ['neonato', 'cucciolo', 'adulto']) {
      const svg = A.petMarkup(id, e, { age });
      assert.ok(clean(svg), `${id} ${e} ${age}`);
      if (t === 'epic') assert.ok(svg.includes('tier-epic') && svg.includes('tier-aura') && svg.includes('tier-ember'), `${id} ${e}`);
      else if (t === 'myth') assert.ok(svg.includes('tier-myth') && svg.includes('tier-halo') && svg.includes('tier-ground'), `${id} ${e}`);
      else assert.ok(!svg.includes('tier'), `${id} non deve avere il livello`);
    }
  }
});

test('plain: true toglie il livello e lascia il resto uguale', () => {
  for (const id of ids) {
    const plain = A.petMarkup(id, 'happy', { plain: true });
    assert.ok(!plain.includes('tier'), id);
    if (!A.tierOf(id)) assert.equal(plain, A.petMarkup(id, 'happy'), id);
    else assert.ok(plain.length < A.petMarkup(id, 'happy').length, id);
  }
});

test("l'umore cambia il livello: tenue quando dorme o sta male, vivo quando è felice", () => {
  for (const id of ['tic', 'rocco']) {
    assert.match(A.petMarkup(id, 'sleep'), /tier-calm/);
    assert.match(A.petMarkup(id, 'sick'), /tier-calm/);
    assert.match(A.petMarkup(id, 'happy'), /tier-joy/);
    assert.match(A.petMarkup(id, 'love'), /tier-joy/);
    assert.match(A.petMarkup(id, 'neutral'), /tier-idle/);
  }
  const embers = (svg) => (svg.match(/tier-ember/g) || []).length;
  assert.ok(embers(A.petMarkup('volt', 'happy')) > embers(A.petMarkup('volt', 'neutral')));
  assert.ok(embers(A.petMarkup('volt', 'sleep')) < embers(A.petMarkup('volt', 'neutral')));
});

test('niente caso: stesso input, stesso disegno', () => {
  for (const id of ['tic', 'volt', 'zigzag', 'rocco', 'stellino']) {
    assert.equal(A.petMarkup(id, 'happy', { age: 'cucciolo' }), A.petMarkup(id, 'happy', { age: 'cucciolo' }));
    assert.equal(A.eggMarkup(id, 85, true), A.eggMarkup(id, 85, true));
  }
});

test('le uova: speciali solo da ben calde, sempre senza NaN', () => {
  for (const id of ids) {
    for (const w of [0, 30, 70, 71, 80, 100]) for (const h of [false, true]) {
      const svg = A.eggMarkup(id, w, h, '#ffc23d');
      assert.ok(clean(svg) && svg.includes('class="egg"'), `${id} ${w}`);
      const special = svg.includes('tier');
      assert.equal(special, !!A.tierOf(id) && w > 70, `${id} a ${w}`);
    }
  }
  assert.ok(!A.eggMarkup('tic', NaN, false).includes('tier'));
  assert.ok(A.eggMarkup('tic', 80, false).includes('#ff922b'));
  assert.ok(A.eggMarkup('rocco', 80, false).includes('#66d9e8'));
});
