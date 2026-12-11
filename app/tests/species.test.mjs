// Le specie (tappa 17): ogni specie si disegna in ogni espressione ed età, e il sorteggio dell'uovo le dà tutte.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import * as A from '../js/art.js';
import { wearMarkup } from '../js/ui/wardrobe.js';

const EXPRS = ['neutral', 'happy', 'love', 'sad', 'sulk', 'sick', 'tired', 'sleep', 'hungry', 'angry', 'eat', 'yuck'];
const AGES = ['neonato', 'cucciolo', 'adolescente', 'adulto'];

test('ogni specie si disegna in ogni espressione ed età, senza NaN né undefined', () => {
  for (const id of Object.keys(S.SPECIES)) {
    for (const expr of EXPRS) for (const age of AGES) {
      const svg = A.petMarkup(id, expr, { age, form: age === 'adulto' ? 'elegante' : null, clean: 20, party: expr === 'happy' });
      assert.ok(svg.length > 500, `${id} ${expr} ${age}`);
      assert.doesNotMatch(svg, /NaN|undefined|null/, `${id} ${expr} ${age}`);
    }
    assert.doesNotMatch(A.eggMarkup(id, 95, true), /NaN|undefined/, `uovo di ${id}`);
    assert.doesNotMatch(wearMarkup(id, 'happy', { testa: 'cilindro', collo: 'papillon', viso: 'tondi' }), /NaN|undefined/, `vestiti di ${id}`);
  }
});

test('le specie nuove hanno dati completi e cibi che esistono', () => {
  for (const sp of Object.values(S.SPECIES)) {
    assert.ok(sp.label && sp.blurb && sp.rarity, sp.id);
    for (const k of ['b1', 'b2', 'bl', 'spot']) assert.match(sp.colors[k], /^#[0-9a-f]{6}$/i, `${sp.id}.${k}`);
    for (const f of [...sp.likes, ...sp.hates]) assert.ok(S.FOODS[f], `${sp.id}: ${f}`);
  }
});

test('il sorteggio dell\'uovo può dare ogni specie non segreta', () => {
  const want = Object.values(S.SPECIES).filter(sp => !sp.secret && sp.weight > 0).map(sp => sp.id).sort();
  const seen = new Set();
  const s = { seed: 12345 };
  for (let i = 0; i < 5000 && seen.size < want.length; i++) seen.add(S.rollSpecies(s));
  assert.deepEqual([...seen].sort(), want);
  assert.ok(!seen.has('stellino'), 'la segreta non esce dal sorteggio');
});
