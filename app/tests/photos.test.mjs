// Foto ricordo: modulo "photos".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import '../js/features/index.js';
import photos, * as P from '../js/features/photos.js';
import * as A from '../js/art.js';
import * as H from '../js/features/home.js';

const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime();
const X = photos.actions;

function hatched(seed = 5, t = at(10)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.pet.asleep = false;
  return s;
}

test('una foto è una descrizione piccola della scena, non un\'immagine', () => {
  const s = hatched();
  const t = at(10, 5);
  S.advance(s, t);
  assert.equal(s.photos, undefined, 'creato solo quando serve');
  const r = X.take(s, t, { expr: 'happy', x: 150, y: 470, caption: '  Il nostro   Gnocco\n ' }, 'a');
  assert.equal(r.ok, true);
  const ph = s.photos.list[0];
  assert.equal(ph.id, r.id);
  assert.equal(ph.by, 'a');
  assert.equal(ph.at, t);
  assert.equal(ph.caption, 'Il nostro Gnocco');
  assert.equal(ph.species, s.pet.species);
  assert.equal(ph.name, 'Gnocco');
  assert.equal(ph.expr, 'happy');
  assert.equal(ph.x, 150);
  assert.equal(ph.lightsOff, false);
  assert.deepEqual(P.homeOfSnap(ph.home).items.map(i => i.id).sort(), H.layoutOf(s).items.map(i => i.id).sort());
  assert.ok(P.jsonSize(ph) < P.MAX_BYTES, `${P.jsonSize(ph)} byte`);
  assert.deepEqual(JSON.parse(JSON.stringify(s.photos)), s.photos, 'serializzabile');
  assert.ok(s.firsts.foto && s.firsts.foto.text === 'La prima foto insieme');
  assert.match(s.log[s.log.length - 1].text, /Ale ha scattato una foto di Gnocco/);
});

test('quello che arriva dal telefono viene controllato', () => {
  const s = hatched();
  const t = at(11);
  S.advance(s, t);
  const r = X.take(s, t, { expr: '<script>', x: 99999, y: -5, caption: 'x'.repeat(500), extra: 'y'.repeat(5000), home: { i: [['razzo', 1, 2]] } }, 'b');
  assert.equal(r.ok, true);
  const ph = s.photos.list[0];
  assert.ok(P.EXPRS.includes(ph.expr));
  assert.ok(ph.x >= 30 && ph.x <= 360);
  assert.ok(ph.y >= 400 && ph.y <= 470);
  assert.equal(ph.caption.length, P.MAX_CAPTION);
  assert.equal(ph.extra, undefined);
  assert.ok(!ph.home.i.some(a => a[0] === 'razzo'), 'la stanza viene dallo stato, non dal telefono');
  assert.equal(X.take(s, t, { snapshot: { expr: 'love', x: 200 }, caption: 42 }, 'a').ok, true);
  assert.equal(s.photos.list[1].expr, 'love');
  assert.equal(s.photos.list[1].caption, '');
  // se dorme, dorme anche nella foto
  s.pet.asleep = true;
  X.take(s, t, { expr: 'happy' }, 'a');
  assert.equal(s.photos.list[2].expr, 'sleep');
  assert.equal(s.photos.list[2].asleep, true);
  // niente cucciolo, niente foto
  s.pet.away = { until: t + S.DAY };
  assert.equal(X.take(s, t, {}, 'a').ok, false);
});

test('anche con la stanza piena e i vestiti, resta sotto i 3 KB', () => {
  const s = hatched();
  const t = at(12);
  S.advance(s, t);
  s.home = H.defaultHome();
  const ids = Object.keys(H.ITEMS);
  for (let i = 0; s.home.items.length < H.MAX_PLACED; i++) s.home.items.push({ uid: s.home.next++, id: ids[i % ids.length], x: 100 + i, y: 300 });
  s.wardrobe = { wearing: { head: 'cappello_paglia', neck: 'sciarpa_rossa', eyes: 'occhiali_cuore' } };
  assert.equal(X.take(s, t, { caption: 'é'.repeat(60) }, 'a').ok, true);
  const ph = s.photos.list[0];
  assert.deepEqual(ph.wear, s.wardrobe.wearing, 'copia di cosa indossa');
  assert.ok(P.jsonSize(ph) < P.MAX_BYTES, `${P.jsonSize(ph)} byte`);
  // un guardaroba enorme non entra nella foto
  s.wardrobe = { wearing: { x: 'z'.repeat(2000) } };
  X.take(s, t, {}, 'a');
  assert.equal(s.photos.list[1].wear, undefined);
  assert.ok(P.jsonSize(s.photos.list[1]) < P.MAX_BYTES);
});

test('al massimo 60 foto: va via la più vecchia, le preferite restano', () => {
  const s = hatched();
  let t = at(13);
  S.advance(s, t);
  for (let i = 0; i < 5; i++) X.take(s, t + i, {}, 'a');
  const keep = [s.photos.list[0].id, s.photos.list[2].id];
  for (const id of keep) assert.equal(X.pin(s, t, { id }).pin, true);
  for (let i = 5; i < 80; i++) X.take(s, t + i, {}, i % 2 ? 'a' : 'b');
  const list = s.photos.list;
  assert.equal(list.length, P.MAX_PHOTOS);
  for (const id of keep) assert.ok(list.some(p => p.id === id), `la preferita ${id} resta`);
  const ids = list.map(p => p.id);
  assert.ok(ids.includes(80), 'l\'ultima c\'è');
  assert.ok(!ids.includes(2), 'la più vecchia non preferita è andata');
  assert.deepEqual([...ids].sort((a, b) => a - b), ids, 'in ordine');
  // tutte preferite: l'album è pieno
  for (const p of list) X.pin(s, t, { id: p.id, on: true });
  const r = X.take(s, t + 100, {}, 'a');
  assert.equal(r.ok, false);
  assert.equal(s.photos.list.length, P.MAX_PHOTOS);
  assert.ok(JSON.stringify(s.photos).length < P.MAX_PHOTOS * P.MAX_BYTES);
});

test('didascalia, stellina e cestino', () => {
  const s = hatched();
  const t = at(14);
  S.advance(s, t);
  const { id } = X.take(s, t, { caption: 'prima' }, 'a');
  assert.equal(X.caption(s, t, { id, caption: ' Al mare  ' }, 'b').caption, 'Al mare');
  assert.equal(s.photos.list[0].caption, 'Al mare');
  assert.equal(X.caption(s, t, { id, caption: { no: 1 } }, 'b').caption, '');
  assert.equal(X.caption(s, t, { id: 999, caption: 'x' }, 'b').ok, false);
  assert.equal(X.pin(s, t, { id }).pin, true);
  assert.equal(X.remove(s, t, { id }, 'a').ok, false, 'le preferite non si buttano');
  assert.equal(X.pin(s, t, { id }).pin, false);
  assert.equal(s.photos.list[0].pin, undefined);
  assert.equal(X.remove(s, t, { id }, 'a').ok, true);
  assert.equal(s.photos.list.length, 0);
  assert.equal(X.remove(s, t, { id }, 'a').ok, false);
  assert.equal(X.pin(s, t, { id: '1; drop' }).ok, false);
  // gli id non si riusano
  assert.equal(X.take(s, t, {}, 'a').id, id + 1);
});

test('l\'altra persona riceve l\'avviso', () => {
  const s = hatched();
  const t = at(15);
  S.advance(s, t);
  const result = X.take(s, t, {}, 'a');
  const out = photos.notify(s, { type: 'photos.take', by: 'a', result, at: t }, ['b']);
  assert.deepEqual(out, [{ pid: 'b', title: 'Foto ricordo', body: 'Ale ha scattato una foto di Gnocco', tag: 'photos' }]);
  assert.deepEqual(photos.notify(s, { type: 'photos.pin', by: 'a', result: { ok: true } }, ['b']), []);
  assert.deepEqual(photos.notify(s, { type: 'photos.take', by: 'a', result: { ok: false } }, ['b']), []);
});

test('la foto si ridisegna uguale, anche dopo aver cambiato la stanza', async () => {
  const s = hatched();
  const t = at(21);
  S.advance(s, t);
  s.pet.lightsOff = true;
  X.take(s, t, { expr: 'love', x: 120 }, 'a');
  const ph = JSON.parse(JSON.stringify(s.photos.list[0]));
  const { sceneMarkup } = await import('../js/ui/photos.js');
  const ui = { A, s };
  const a = sceneMarkup(ui, ph);
  assert.ok(a.includes('darkMask'), 'al buio');
  s.home = H.defaultHome();
  s.home.wall = 'menta';
  s.home.items = s.home.items.filter(i => i.id !== 'lampada_stelo');
  s.pet.lightsOff = false;
  assert.equal(sceneMarkup(ui, ph), a);
});
