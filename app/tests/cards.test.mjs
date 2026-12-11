// Le carte delle specie (js/ui/cards.js): le parti pure. Dati, statistiche, numeri, cornici e scenari.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import * as R from '../js/rarity.js';
import cards, * as C from '../js/ui/cards.js';
import * as CL from '../js/features/collection.js';
import * as A from '../js/art.js';

const IDS = Object.keys(S.SPECIES);

test('il modulo ha il contratto delle interfacce', () => {
  assert.equal(cards.id, 'cards');
  assert.equal(typeof cards.install, 'function');
  assert.equal(typeof C.openCard, 'function');
  assert.equal(typeof C.openPack, 'function');
});

test('ogni specie ha la sua carta numerata n/totale, in ordine e senza doppioni', () => {
  const seen = new Set();
  IDS.forEach((id, i) => {
    const n = C.numberOf(id);
    assert.equal(n.n, i + 1);
    assert.equal(n.total, IDS.length);
    assert.equal(n.text, `${i + 1}/${IDS.length}`);
    seen.add(n.n);
  });
  assert.equal(seen.size, IDS.length);
  assert.equal(C.numberOf('briciola').text, `1/${IDS.length}`);
});

test('ogni specie ha uno scenario animato, per la finestra e per la tutta arte', () => {
  for (const id of IDS) {
    assert.ok(C.SCENES[id], `manca lo scenario di ${id}`);
    assert.ok(C.SCENES[id].name && typeof C.SCENES[id].name === 'string');
    for (const full of [false, true]) {
      const L = C.sceneLayers(id, full);
      for (const k of ['sky', 'far', 'mid', 'ground', 'front']) assert.equal(typeof L[k], 'string', `${id} ${k}`);
      const all = Object.values(L).join('');
      assert.ok(all.length > 400, `${id}: scenario troppo vuoto`);
      assert.match(all, /class="a-/, `${id}: nessuna animazione`);
      assert.ok(!/NaN|undefined/.test(all), `${id}: numeri rotti nello scenario`);
      // i gruppi si chiudono tutti
      assert.equal((all.match(/<g[\s>]/g) || []).length, (all.match(/<\/g>/g) || []).length, `${id}: <g> non bilanciati`);
      // sempre uguale: niente Math.random negli scenari
      assert.deepEqual(C.sceneLayers(id, full), L);
    }
  }
  // gli scenari sono diversi tra loro
  const skies = new Set(IDS.map(id => C.sceneLayers(id, true).sky));
  assert.equal(skies.size, IDS.length);
});

test('le statistiche vengono dalla specie', () => {
  for (const id of IDS) {
    const st = C.statsOf(S.SPECIES[id]);
    assert.deepEqual(st.map(x => x.key), ['fame', 'sonno', 'bagno', 'sveglia']);
    for (const x of st.slice(0, 3)) assert.ok(x.value >= 1 && x.value <= 5 && x.text, `${id} ${x.key}`);
    assert.match(st[3].text, /^alle \d{1,2}:\d\d$/);
  }
  const by = (id, k) => C.statsOf(S.SPECIES[id]).find(x => x.key === k);
  assert.equal(by('dino', 'fame').value, 5);         // hunger 1.3
  assert.equal(by('tic', 'fame').value, 1);          // hunger 0.8
  assert.ok(by('nuvola', 'sonno').value > by('volt', 'sonno').value);
  assert.equal(by('brace', 'bagno').text, 'lo odia'); // bath -2
  assert.equal(by('pinna', 'bagno').text, 'lo adora'); // bath 2
  assert.equal(by('briciola', 'bagno').text, 'così così');
  assert.equal(by('nuvola', 'sveglia').text, 'alle 8:30');
});

test('i gusti usano i nomi dei cibi', () => {
  for (const id of IDS) {
    const sp = S.SPECIES[id], t = C.tastesOf(sp);
    assert.deepEqual(t.likes, sp.likes.map(k => S.FOODS[k].label));
    assert.deepEqual(t.hates, sp.hates.map(k => S.FOODS[k].label));
  }
});

test('cornice e lamina secondo la rarità', () => {
  const fr = (id) => C.frameOf(S.SPECIES[id]);
  for (const id of IDS) {
    const f = fr(id), r = R.norm(S.SPECIES[id].rarity);
    if (r === R.COMMON) assert.deepEqual([f.full, f.foil, f.kind], [false, 'none', 't0'], id);
    if (r === R.UNCOMMON) assert.deepEqual([f.full, f.kind], [false, 't1'], id);
    if (r === R.RARE) assert.deepEqual([f.full, f.foil, f.kind], [false, 'sheen', 't2'], id);
    if (r === R.EPIC) assert.deepEqual([f.full, f.foil, f.kind], [true, 'gold', 'epic'], id);
    if (r === R.VERY_RARE) assert.deepEqual([f.full, f.foil, f.kind], [true, 'rainbow', 'vr'], id);
  }
  assert.equal(fr('tic').foil, 'gold');
  assert.equal(fr('volt').full, true);
  assert.equal(fr('rocco').foil, 'rainbow');
  assert.equal(fr('stellino').full, true);   // la segreta è sempre a tutta arte
  assert.equal(fr('perla').full, false);
});

test('i dati della carta: nome dalla specie, numero, scenario e il vostro nome', () => {
  for (const id of IDS) {
    const d = C.cardData(id);
    assert.equal(d.label, S.SPECIES[id].label);
    assert.equal(d.blurb, S.SPECIES[id].blurb);
    assert.equal(d.scene, C.SCENES[id].name);
    assert.equal(d.number.text, C.numberOf(id).text);
    assert.equal(d.yours, '');
  }
  assert.equal(C.cardData('zigzag').label, S.SPECIES.zigzag.label);
  assert.equal(C.cardData('stellino').secret, true);
  assert.equal(C.cardData('perla').delicate, true);
  assert.equal(C.cardData('briciola', { name: 'Gnocco' }).yours, 'Gnocco');
  assert.equal(C.cardData('nessuno'), null);
});

// ---------- tappa 20: le carte della collezione ----------
const ALL = CL.cardList();
const clean = (h, what) => { assert.ok(!/NaN|undefined|\[object Object\]/.test(h), `${what}: valori rotti`); };
const balanced = (h, what) => {
  assert.equal((h.match(/<g[\s>]/g) || []).length, (h.match(/<\/g>/g) || []).length, `${what}: <g> non bilanciati`);
  assert.equal((h.match(/<svg[\s>]/g) || []).length, (h.match(/<\/svg>/g) || []).length, `${what}: <svg> non bilanciati`);
};

test('il modulo esporta le funzioni della collezione', () => {
  for (const k of ['cardThumb', 'openCatalogCard', 'openPackOf', 'bigCardHTML', 'catalogFrame', 'suffixIds']) assert.equal(typeof C[k], 'function', k);
  assert.equal(typeof C.HOLO_COLORS, 'object');
});

test('HOLO_COLORS: ogni specie ha la sua tavolozza luccicante, con colori validi e diversi dai normali', () => {
  const hex = /^#[0-9a-f]{6}$/i;
  for (const id of IDS) {
    const h = C.HOLO_COLORS[id];
    assert.ok(h, `manca la tavolozza olografica di ${id}`);
    assert.deepEqual(Object.keys(h).sort(), ['b1', 'b2', 'bl', 'spot'], id);
    for (const k of ['b1', 'b2', 'bl', 'spot']) assert.match(h[k], hex, `${id}.${k}`);
    assert.notEqual(h.b1.toLowerCase(), S.SPECIES[id].colors.b1.toLowerCase(), `${id}: il corpo olografico è uguale al normale`);
  }
  assert.equal(Object.keys(C.HOLO_COLORS).length, IDS.length);
  assert.equal(new Set(IDS.map(id => C.HOLO_COLORS[id].b1)).size, IDS.length, 'due olografiche con lo stesso colore');
});

test('petMarkup: o.colors cambia i colori del disegno, senza toccare il resto', () => {
  for (const id of IDS) {
    const base = A.petMarkup(id, 'happy', { plain: true });
    const holo = A.petMarkup(id, 'happy', { plain: true, colors: C.HOLO_COLORS[id] });
    assert.notEqual(holo, base, `${id}: o.colors non ha effetto`);
    assert.ok(holo.includes(C.HOLO_COLORS[id].b1) || holo.includes(C.HOLO_COLORS[id].b2), `${id}: i colori olografici non compaiono`);
    assert.equal(A.petMarkup(id, 'happy', { plain: true }), base, `${id}: senza colori deve restare uguale`);
  }
  assert.equal(S.SPECIES.briciola.colors.b1, '#ffc062'); // la specie non viene modificata
});

test('suffixIds rinomina id e riferimenti insieme', () => {
  const s = '<defs><linearGradient id="a"/></defs><path fill="url(#a)"/><use href="#a"/>';
  assert.equal(C.suffixIds(s, '-x'), '<defs><linearGradient id="a-x"/></defs><path fill="url(#a-x)"/><use href="#a-x"/>');
});

test('la cornice di ogni carta segue la sua rarità (leggendaria compresa)', () => {
  const kinds = new Set();
  for (const c of ALL) {
    const fr = C.catalogFrame(c);
    kinds.add(fr.kind);
    const r = R.norm(c.rarity);
    const want = { comune: 't0', 'non comune': 't1', raro: 't2', epico: 'epic', rarissimo: 'vr', leggendario: 'leg' }[r];
    assert.equal(fr.kind, want, c.id);
    if (r === R.LEGENDARY) assert.match(fr.cls, /\bshine\b/, c.id);
    if (c.variant === 'arte') { assert.equal(fr.full, true, c.id); assert.match(fr.cls, /^arte/, c.id); }
    if (c.variant === 'holo') assert.equal(fr.foil, 'holo', c.id);
    if (c.kind !== 'specie') assert.equal(fr.full, true, c.id);
  }
  assert.ok(kinds.has('leg'), 'nessuna carta leggendaria nel catalogo?');
});

test('ogni carta del catalogo ha la sua miniatura: normale, mancante, con doppioni, nuova, regalata', () => {
  for (const c of ALL) {
    const h = C.cardThumb({}, c.id);
    clean(h, c.id); balanced(h, c.id);
    assert.match(h, /class="ct ct-/, c.id);
    assert.ok(h.includes(`data-card-id="${c.id}"`), c.id);
    assert.ok(h.includes(`<span class="ct-n">${c.n}</span>`), `${c.id}: manca il numero`);
    assert.ok(h.length < 16000, `${c.id}: miniatura troppo pesante (${h.length})`);
    assert.ok(!/class="a-/.test(h), `${c.id}: la miniatura deve essere ferma`);
    const miss = C.cardThumb({}, c.id, { missing: true });
    clean(miss, c.id);
    assert.match(miss, /ct-miss/);
    assert.ok(!miss.includes('<svg'), `${c.id}: il dorso non deve mostrare il disegno`);
    assert.ok(miss.includes(`>${c.n}<`), `${c.id}: il dorso deve avere il numero`);
    const many = C.cardThumb({}, c.id, { count: 3, isNew: true, gift: 'Carmela' });
    clean(many, c.id);
    assert.match(many, /×3/); assert.match(many, /Nuova!/); assert.match(many, /Regalo di Carmela/);
    assert.ok(!/×1/.test(C.cardThumb({}, c.id, { count: 1 })), `${c.id}: ×1 non si mostra`);
  }
  assert.equal(C.cardThumb({}, 'nessuna'), '');
  assert.ok(!C.cardThumb({}, 'sp:briciola:base', { gift: '<b>' }).includes('<b>'), 'il nome va protetto');
  // l'olografica ha i suoi id (non ruba le sfumature alla normale)
  const holo = C.cardThumb({}, 'sp:briciola:holo');
  assert.ok(holo.includes(C.HOLO_COLORS.briciola.b1));
  assert.ok(!/id="cr-briciola-[a-z]+"/.test(holo) && /id="cr-briciola-[a-z]+-holo"/.test(holo));
});

test('ogni carta del catalogo ha la sua carta grande, animata e sempre uguale', () => {
  const skies = new Set();
  for (const c of ALL) {
    const h = C.bigCardHTML({}, c.id, { pet: 'briciola' });
    assert.ok(h.length > 1500, `${c.id}: carta vuota`);
    clean(h, c.id); balanced(h, c.id);
    assert.match(h, /class="cd-card /, c.id);
    assert.match(h, /class="a-/, `${c.id}: nessuna animazione`);
    assert.ok(h.includes(`${c.n}/${ALL.length}`), `${c.id}: manca il numero n/totale`);
    assert.ok(h.includes(R.label(c.rarity)), `${c.id}: manca la rarità`);
    assert.equal(C.bigCardHTML({}, c.id, { pet: 'briciola' }), h, `${c.id}: non è deterministica`);
    if (c.variant === 'holo') { assert.match(h, /Olografica/); assert.match(h, /f-holo/); assert.ok(h.includes(C.HOLO_COLORS[c.species].b1), c.id); }
    if (c.variant === 'arte') { assert.match(h, /Arte speciale/); assert.ok(h.includes(C.ARTE[c.species].name.replace(/'/g, '&#39;')), c.id); }
    if (c.kind !== 'specie') {
      assert.ok(h.includes(c.blurb.slice(0, 20).replace(/'/g, '&#39;')), `${c.id}: manca la descrizione`);
      skies.add(c.kind === 'luogo' ? C.placeLayers(c.place).sky : C.momentLayers(c.moment).sky);
    }
    if (R.norm(c.rarity) === R.LEGENDARY) assert.match(h, /\bshine\b/, c.id);
  }
  assert.equal(skies.size, CL.PLACES.length + CL.MOMENTS.length + CL.STORY_CARDS.length, 'luoghi, momenti e capitoli della storia devono avere scene diverse');
  assert.equal(C.bigCardHTML({}, 'nessuna'), '');
  // il vostro cucciolo nei momenti che lo prevedono; senza, l'illustrazione resta
  assert.ok(C.bigCardHTML({}, 'momento:prima-foto', { pet: 'perla' }).length > C.bigCardHTML({}, 'momento:prima-foto').length);
  assert.ok(C.bigCardHTML({}, 'momento:sfilata', { pet: { species: 'volt' } }).length > C.bigCardHTML({}, 'momento:sfilata').length);
});

test("l'arte speciale: una scena e una posa per specie, tutte diverse", () => {
  const names = new Set(), draws = new Set(), exprs = new Set();
  for (const id of IDS) {
    const th = C.ARTE[id];
    assert.ok(th && th.name && th.expr, `manca l'arte speciale di ${id}`);
    names.add(th.name); draws.add(th.draw); exprs.add(th.expr);
    const L = C.arteLayers(id);
    for (const k of ['sky', 'far', 'mid', 'ground', 'front']) assert.equal(typeof L[k], 'string', `${id} ${k}`);
    const all = Object.values(L).join('');
    clean(all, id); balanced(all, id);
    assert.deepEqual(C.arteLayers(id), L);
    assert.notEqual(L.sky, C.sceneLayers(id, true).sky, `${id}: la scena è quella della carta normale`);
  }
  assert.equal(names.size, IDS.length);
  assert.equal(draws.size, IDS.length);
  for (const e of ['sleep', 'love', 'happy']) assert.ok(exprs.has(e), `nessuna arte con l'espressione ${e}`);
});

test('nessun Math.random nei disegni delle carte', async () => {
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../js/ui/cards.js', import.meta.url), 'utf8');
  const art = src.slice(src.indexOf('// ---------- la collezione (tappa 20)'), src.indexOf('// ---------- la miniatura per il raccoglitore'));
  assert.ok(art.length > 10000);
  assert.ok(!art.includes('Math.random'), 'i disegni devono essere deterministici');
});
