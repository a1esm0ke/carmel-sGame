// Vestiti e accessori: l'armadio del cucciolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import W, { ITEMS, SLOTS, autoChange, fondness, inShop, seasonOf } from '../js/features/wardrobe.js';
import { wearMarkup } from '../js/ui/wardrobe.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
const A = W.actions;

function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.coins = 500;
  return s;
}

test('catalogo: almeno 20 accessori nei 3 posti, prezzi tra 6 e 60 (vetrina a parte), qualcuno solo da regalare', () => {
  const ids = Object.keys(ITEMS);
  assert.ok(ids.length >= 20);
  for (const sl of SLOTS) assert.ok(ids.some(id => ITEMS[id].slot === sl.id), sl.id);
  for (const id of ids) {
    const d = ITEMS[id];
    assert.ok(d.vetrina ? d.price >= 50 && d.price <= 400 : d.price >= 6 && d.price <= 60, id); // ribilanciato: prima 6..40
    assert.ok(d.name && d.un && d.il, id);
    assert.ok(wearMarkup('briciola', 'happy', { [d.slot]: id }).length > 50, `disegno di ${id}`);
  }
  assert.ok(ids.filter(id => ITEMS[id].gift).length >= 2);
});

test('comprare: costa ghiande, una volta sola, niente regali-esclusivi, niente fuori stagione', () => {
  const s = hatched();
  const t = at(10, 0, 15, 0); // gennaio: inverno
  s.coins = 20;
  let r = A.buy(s, t, { id: 'berretto' }, 'a');
  assert.ok(r.ok);
  assert.equal(s.coins, 20 - ITEMS.berretto.price);
  assert.deepEqual(s.wardrobe.owned.berretto, { by: 'a', at: t });
  assert.equal(s.wardrobe.wearing.testa, null, 'comprare non vuol dire indossare');
  assert.equal(A.buy(s, t, { id: 'berretto' }, 'b').ok, false, 'ce l\'ha già');
  assert.equal(A.buy(s, t, { id: 'cilindro' }, 'a').ok, false, 'solo da regalare');
  assert.equal(A.buy(s, t, { id: 'nonesiste' }, 'a').ok, false);
  assert.equal(A.buy(s, t, { id: '__proto__' }, 'a').ok, false);
  assert.equal(A.buy(s, t, null, 'a').ok, false);
  r = A.buy(s, t, { id: 'cuffie' }, 'a');
  assert.equal(r.ok, false, 'non bastano le ghiande');
  assert.equal(s.coins, 10);
  // la paglia d'inverno non c'è, la sciarpa sì
  s.coins = 100;
  assert.equal(seasonOf(s, t), 'winter');
  assert.equal(A.buy(s, t, { id: 'paglia' }, 'a').ok, false);
  assert.ok(A.buy(s, t, { id: 'sciarpa' }, 'a').ok);
  const summer = at(10, 0, 15, 6);
  assert.ok(inShop(s, summer, 'paglia'));
  assert.ok(!inShop(s, summer, 'natale'));
  // ...ma se fuori si gela, la sciarpa arriva anche d'estate
  s.weather = { kind: 'snow', temp: 2, at: summer };
  assert.ok(inShop(s, summer, 'natale'));
});

test('regalare: si ricorda chi, lo mette subito, lo rende felice', () => {
  const s = hatched();
  const t = at(11);
  s.pet.mood = 50;
  const bond = s.pet.bond.b;
  const r = A.gift(s, t, { id: 'cilindro' }, 'b');
  assert.ok(r.ok);
  assert.equal(r.anim, 'love');
  assert.deepEqual(s.wardrobe.owned.cilindro, { by: 'b', at: t, gift: true });
  assert.equal(s.wardrobe.wearing.testa, 'cilindro');
  assert.ok(s.pet.mood > 50);
  assert.ok(s.pet.bond.b > bond);
  assert.ok(s.firsts.regalo_armadio);
  assert.match(s.log.at(-1).text, /Bea ha regalato a Gnocco un cilindro/);
  assert.equal(A.gift(s, t, { id: 'cilindro' }, 'a').ok, false, 'ce l\'ha già');
  // l'avviso all'altro
  const msgs = W.notify(s, { type: 'wardrobe.gift', by: 'b', result: r }, ['a']);
  assert.deepEqual(msgs.map(m => [m.pid, m.body]), [['a', 'Bea ha regalato a Gnocco un cilindro elegante']]);
  assert.deepEqual(W.notify(s, { type: 'wardrobe.buy', by: 'b', result: { ok: true, id: 'berretto' } }, ['a']), []);
  // senza cucciolo niente regali
  s.pet.away = { until: t + S.DAY };
  assert.equal(A.gift(s, t, { id: 'lana' }, 'a').ok, false);
});

test('indossare: solo cose sue, al posto giusto, e togliere', () => {
  const s = hatched();
  const t = at(12);
  A.buy(s, t, { id: 'papillon' }, 'a');
  A.buy(s, t, { id: 'sole' }, 'a');
  assert.equal(A.wear(s, t, { slot: 'testa', id: 'papillon' }, 'a').ok, false, 'il papillon non va in testa');
  assert.equal(A.wear(s, t, { slot: 'collo', id: 'bandana' }, 'a').ok, false, 'non ce l\'ha');
  assert.equal(A.wear(s, t, { slot: 'piedi', id: 'papillon' }, 'a').ok, false);
  assert.equal(A.wear(s, t, { slot: 'constructor', id: null }, 'a').ok, false);
  assert.ok(A.wear(s, t, { slot: 'collo', id: 'papillon' }, 'a').ok);
  assert.ok(A.wear(s, t, { slot: 'viso', id: 'sole' }, 'b').ok);
  assert.deepEqual(s.wardrobe.wearing, { testa: null, collo: 'papillon', viso: 'sole' });
  assert.ok(A.wear(s, t, { slot: 'collo', id: null }, 'b').ok);
  assert.equal(s.wardrobe.wearing.collo, null);
  assert.ok(A.wear(s, t, { slot: 'collo', id: null }, 'b').ok, 'togliere niente va bene lo stesso');
  assert.ok(s.firsts.vestito);
});

test('disegno: quando dorme toglie gli occhiali (la mascherina invece resta), alla festa vince il cappellino', () => {
  const on = { testa: 'lana', collo: 'sciarpa', viso: 'sole' };
  assert.match(wearMarkup('perla', 'happy', on), /wd-viso/);
  assert.doesNotMatch(wearMarkup('perla', 'sleep', on), /wd-viso/);
  assert.match(wearMarkup('perla', 'sleep', on), /wd-collo/);
  assert.match(wearMarkup('perla', 'sleep', { viso: 'mascherina' }), /wd-viso/);
  assert.doesNotMatch(wearMarkup('perla', 'happy', on, { party: true }), /wd-testa/);
  assert.equal(wearMarkup('brace', 'happy', {}), '');
});

function dressed(seed) {
  const s = hatched(seed);
  const t = at(9);
  A.buy(s, t, { id: 'berretto' }, 'a');
  A.buy(s, t, { id: 'fiocco' }, 'a');
  A.buy(s, t, { id: 'corona' }, 'a');
  A.gift(s, t, { id: 'cilindro' }, 'b');
  A.wear(s, t, { slot: 'testa', id: null }, 'a');
  s.wardrobe.manualAt = 0;
  return s;
}

test('si cambia da sé: deterministico, preferisce i regali di chi ama di più', () => {
  // stessa partita, stesse scelte
  const run = (seed) => {
    const s = dressed(seed);
    const out = [];
    for (let i = 0; i < 400; i++) {
      s.wardrobe.autoAt = 0; s.pet.asleep = false;
      const c = autoChange(s, at(12) + i * S.HOUR);
      if (c) { out.push(c.id); s.wardrobe.wearing.testa = null; }
    }
    return out;
  };
  const a1 = run(7), a2 = run(7);
  assert.deepEqual(a1, a2);
  assert.ok(a1.length > 10, `cambi: ${a1.length}`);
  const gifts = a1.filter(id => id === 'cilindro').length;
  assert.ok(gifts > a1.length / 4, `regalo scelto ${gifts}/${a1.length}`);
  // con più legame con chi ha regalato, il regalo piace di più
  const s = dressed(3);
  s.pet.bond.b = 10; const low = fondness(s, 'cilindro');
  s.pet.bond.b = 90; const high = fondness(s, 'cilindro');
  assert.ok(high > low && low > fondness(s, 'berretto'));
});

test('si cambia da sé: rispetta voi, il sonno e il tempo, e lo scrive nel diario', () => {
  const s = dressed(11);
  A.gift(s, at(9), { id: 'cuori' }, 'b');
  A.wear(s, at(9), { slot: 'collo', id: null }, 'a');
  s.wardrobe.manualAt = 0;
  s.pet.asleep = true;
  assert.equal(autoChange(s, at(12)), null, 'dorme');
  s.pet.asleep = false;
  s.wardrobe.manualAt = at(12) - S.HOUR;
  assert.equal(autoChange(s, at(12)), null, 'l\'avete appena vestito');
  s.wardrobe.manualAt = 0;
  // fa freddo: prima o poi si mette la sciarpa (il regalo di Bea)
  let got = null;
  for (let i = 0; i < 30 && !got; i++) {
    const t = at(12) + i * S.HOUR;
    s.weather = { kind: 'cloudy', temp: 3, at: t };
    s.wardrobe.autoAt = 0;
    const c = autoChange(s, t);
    if (c && c.slot === 'collo') got = c;
  }
  assert.ok(got, 'col freddo si copre');
  assert.equal(s.wardrobe.wearing.collo, 'cuori');
  assert.ok(s.log.some(l => l.text === 'Gnocco ha deciso di mettersi la sciarpa coi cuori di Bea.'));
  assert.ok(s.firsts.vestito_da_solo);
  // fa caldo: se la toglie
  let off = false;
  for (let i = 0; i < 30 && !off; i++) {
    const t = at(13) + (40 + i) * S.HOUR;
    s.weather = { kind: 'clear', temp: 27, at: t };
    s.wardrobe.autoAt = 0;
    const c = autoChange(s, t);
    if (c && c.slot === 'collo' && c.id === null) off = true;
  }
  assert.ok(off);
});

test('nel tempo che passa: si cambia ogni tanto, e lo stato resta JSON', () => {
  const s = dressed(21);
  s.pet.lastCareAt = at(9);
  const before = s.log.length;
  // qualche giorno di vita, curato
  for (let d = 0; d < 4; d++) {
    const t = at(9) + d * S.DAY;
    S.advance(s, t + 12 * S.HOUR);
    S.feed(s, s.t, 'mela', 'a');
    s.pet.full = 90; s.pet.health = 90; s.pet.mood = 80; s.pet.clean = 90;
  }
  assert.ok(s.wardrobe.auto, "in quattro giorni si è cambiato almeno una volta");
  assert.ok(s.log.length >= before);
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy.wardrobe, s.wardrobe);
  for (const sl of SLOTS) {
    const id = s.wardrobe.wearing[sl.id];
    assert.ok(id === null || (ITEMS[id].slot === sl.id && s.wardrobe.owned[id]));
  }
});
