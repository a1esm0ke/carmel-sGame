// Arredare la stanza: modulo "home".
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import home, * as H from '../js/features/home.js';
import { Room, handleRoom, makeCode } from '../server/core.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
const A = home.actions;

function couple(seed = 5) {
  const s = S.newGame(at(9), seed);
  S.addPlayer(s, at(9), 'a', 'Ale');
  S.addPlayer(s, at(9), 'b', 'Bea');
  return s;
}
const ids = (h) => h.items.map(i => i.id).sort();

test('la stanza di partenza è quella di sempre', () => {
  const s = couple();
  assert.equal(s.home, undefined, 'creata solo quando serve');
  const h = H.layoutOf(s);
  assert.deepEqual(ids(h), ['bacheca', 'cuccia', 'lampada_stelo', 'mensola', 'tappeto_rosa']);
  assert.equal(h.wall, 'rosa');
  assert.equal(h.floor, 'legno');
  assert.deepEqual(H.bedSpot(h), { x: 320, y: 444 }, 'dorme dove dormiva prima');
  assert.deepEqual(H.corkBox(h), { x0: 236, y0: 122, x1: 324, y1: 188 });
  // tutto quello che c'è nella stanza è anche "posseduto", e la cantina è vuota
  for (const it of h.items) assert.equal(H.spare(h, it.id), 0);
  // la prima azione la crea uguale
  A.setWall(s, at(10), { id: 'rosa' }, 'a');
  assert.deepEqual(s.home, H.defaultHome());
});

test('il catalogo è completo e ogni oggetto ha disegno, prezzo e zona', async () => {
  const items = Object.entries(H.ITEMS);
  assert.ok(items.length >= 24, `${items.length} oggetti`);
  assert.ok(Object.keys(H.WALLS).length >= 4);
  assert.ok(Object.keys(H.FLOORS).length >= 3);
  const byCat = {};
  for (const [, d] of items) byCat[d.cat] = (byCat[d.cat] || 0) + 1;
  for (const c of ['cucce', 'tappeti', 'lampade', 'piante', 'quadri']) assert.ok(byCat[c] >= 3, c);
  for (const c of ['mensole', 'sedute', 'tende', 'giochi']) assert.ok(byCat[c] >= 1, c);
  const free = new Set(H.layoutOf(null).items.map(i => i.id));
  const art = await import('../js/art.js');
  for (const [id, d] of items) {
    assert.ok(['wall', 'floor', 'rug', 'window'].includes(d.zone), id);
    if (free.has(id)) assert.equal(d.price, 0, id);
    else if (d.vetrina) assert.ok(d.price >= 50 && d.price <= 400, `${id}: ${d.price}`); // rarità della vetrina
    else assert.ok(d.price >= 5 && d.price <= 90, `${id}: ${d.price}`); // ribilanciato: prima 5..60
    assert.ok(d.name && d.un && d.il && d.nw, id);
    assert.ok(art.itemMarkup(id).length > 40, `disegno di ${id}`);
    // la posizione di partenza sta già nella sua zona
    assert.deepEqual(H.clampPos(id, d.at[0], d.at[1]), { x: d.at[0], y: d.at[1] }, id);
  }
  for (const id of Object.keys(H.WALLS)) assert.ok(art.wallMarkup(id).includes('<rect'));
  for (const id of Object.keys(H.FLOORS)) assert.ok(art.floorMarkup(id).includes('<rect'));
});

test('comprare: servono le ghiande, e niente si guadagna arredando', () => {
  const s = couple();
  s.coins = 10;
  const r0 = A.buy(s, at(10), { id: 'poltrona' }, 'a');
  assert.equal(r0.ok, false);
  assert.equal(s.coins, 10);
  assert.equal(s.home.owned.poltrona, undefined);
  assert.equal(s.firsts.arredo, undefined);

  const r = A.buy(s, at(10), { id: 'cactus' }, 'b');
  assert.equal(r.ok, true);
  assert.equal(s.coins, 2);
  assert.equal(s.home.owned.cactus, 1);
  const it = s.home.items.find(i => i.uid === r.uid);
  assert.equal(it.id, 'cactus', 'appena comprato è già nella stanza');
  assert.ok(s.firsts.arredo, 'primo acquisto nell\'album');
  assert.ok(s.log.at(-1).text.includes('Bea') && s.log.at(-1).text.includes('cactus'));
  assert.equal(s.log.at(-1).by, 'b');

  assert.equal(A.buy(s, at(10), { id: 'nonesiste' }, 'a').ok, false);
  assert.equal(A.buy(s, at(10), { id: '__proto__' }, 'a').ok, false);
  assert.equal(A.buy(s, at(10), { id: 'cuccia' }, 'a').ok, false, 'la cuccia viola ce l\'avete già');
  s.coins = 500;
  assert.ok(A.buy(s, at(10), { id: 'cactus' }, 'a').ok);
  assert.ok(A.buy(s, at(10), { id: 'cactus' }, 'a').ok);
  assert.equal(A.buy(s, at(10), { id: 'cactus' }, 'a').ok, false, 'massimo tre');
  // nessun acquisto o spostamento fa guadagnare ghiande
  const c = s.coins;
  A.place(s, at(11), { uid: r.uid, x: 100, y: 450 }, 'a');
  A.store(s, at(11), { uid: r.uid }, 'a');
  A.place(s, at(11), { id: 'cactus' }, 'a');
  assert.equal(s.coins, c);
});

test('una cuccia nuova prende il posto della vecchia, che va in cantina', () => {
  const s = couple();
  s.coins = 200; // ribilanciato: prima 100
  const old = H.bedOf(H.layoutOf(s));
  const r = A.buy(s, at(10), { id: 'nuvola' }, 'a');
  assert.ok(r.ok);
  assert.equal(r.swapped, 'cuccia');
  const beds = s.home.items.filter(i => H.ITEMS[i.id].group === 'bed');
  assert.equal(beds.length, 1);
  assert.equal(beds[0].id, 'nuvola');
  assert.equal(beds[0].x, old.x, 'stesso posto');
  assert.equal(H.spare(s.home, 'cuccia'), 1);
  // e si può rimettere la vecchia
  const back = A.place(s, at(11), { id: 'cuccia' }, 'b');
  assert.ok(back.ok);
  assert.equal(s.home.items.filter(i => H.ITEMS[i.id].group === 'bed').length, 1);
  assert.equal(H.spare(s.home, 'nuvola'), 1);
  // le tende: una sola alla volta
  A.buy(s, at(12), { id: 'tende_rosa' }, 'a');
  A.buy(s, at(12), { id: 'tende_pois' }, 'a');
  assert.deepEqual(s.home.items.filter(i => H.ITEMS[i.id].zone === 'window').map(i => i.id), ['tende_pois']);
});

test('ogni oggetto resta nella sua zona', () => {
  const s = couple();
  s.coins = 200;
  const q = A.buy(s, at(10), { id: 'quadro_cuore' }, 'a');
  // un quadro trascinato sul pavimento resta appeso al muro
  const m = A.place(s, at(10), { uid: q.uid, x: 200, y: 520 }, 'a');
  assert.ok(m.ok);
  const it = s.home.items.find(i => i.uid === q.uid);
  assert.ok(it.y + H.ITEMS.quadro_cuore.box[3] <= 424, `quadro a y=${it.y}`);
  A.place(s, at(10), { uid: q.uid, x: -500, y: -500 }, 'a');
  assert.ok(it.x + H.ITEMS.quadro_cuore.box[0] >= 0 && it.y + H.ITEMS.quadro_cuore.box[1] >= 30);
  // un pouf trascinato sul muro resta sul pavimento
  const p = A.buy(s, at(10), { id: 'pouf' }, 'a');
  A.place(s, at(10), { uid: p.uid, x: 9999, y: 100 }, 'a');
  const pf = s.home.items.find(i => i.uid === p.uid);
  assert.ok(pf.y >= 436 && pf.y <= 496, `pouf a y=${pf.y}`);
  assert.ok(pf.x + H.ITEMS.pouf.box[2] <= 390);
  // le tende non si spostano dalla finestra
  const t = A.buy(s, at(10), { id: 'tende_stelle' }, 'a');
  A.place(s, at(10), { uid: t.uid, x: 300, y: 400 }, 'a');
  const tt = s.home.items.find(i => i.uid === t.uid);
  assert.deepEqual([tt.x, tt.y], [H.WINDOW_AT.x, H.WINDOW_AT.y]);
  // tappeti sul pavimento
  assert.ok(H.clampPos('tappeto_rosa', 180, 200).y >= 452);
  // argomenti strani
  assert.equal(A.place(s, at(10), { uid: q.uid, x: 'a', y: 3 }, 'a').ok, false);
  assert.equal(A.place(s, at(10), { uid: 999, x: 1, y: 1 }, 'a').ok, false);
  assert.equal(A.place(s, at(10), { id: 'poltrona' }, 'a').ok, false, 'non ce l\'avete');
  assert.equal(A.place(s, at(10), { uid: q.uid, x: NaN, y: 1 }, 'a').ok, false);
});

test('non si può mettere via l\'ultima cuccia, né la bacheca', () => {
  const s = couple();
  const bed = H.bedOf(H.layoutOf(s));
  const r = A.store(s, at(10), { uid: bed.uid }, 'a');
  assert.equal(r.ok, false);
  assert.equal(s.home.items.filter(i => H.ITEMS[i.id].group === 'bed').length, 1);
  const cork = s.home.items.find(i => i.id === 'bacheca');
  assert.equal(A.store(s, at(10), { uid: cork.uid }, 'a').ok, false);
  // il resto sì, e torna dalla cantina
  const lamp = s.home.items.find(i => i.id === 'lampada_stelo');
  const st = A.store(s, at(10), { uid: lamp.uid }, 'b');
  assert.ok(st.ok);
  assert.ok(!s.home.items.some(i => i.id === 'lampada_stelo'));
  assert.equal(H.spare(s.home, 'lampada_stelo'), 1);
  assert.ok(s.log.at(-1).text.startsWith('Bea ha messo via'));
  assert.equal(A.store(s, at(10), { uid: lamp.uid }, 'b').ok, false, 'già via');
  const back = A.place(s, at(11), { id: 'lampada_stelo', x: 60, y: 450 }, 'a');
  assert.ok(back.ok);
  assert.equal(H.spare(s.home, 'lampada_stelo'), 0);
  assert.equal(A.place(s, at(11), { id: 'lampada_stelo' }, 'a').ok, false, 'la cantina è vuota');
});

test('carta da parati e pavimento', () => {
  const s = couple();
  s.coins = 30;
  assert.equal(A.setWall(s, at(10), { id: 'menta' }, 'a').ok, false, 'prima va comprata');
  assert.equal(A.setWall(s, at(10), { id: 'boh' }, 'a').ok, false);
  const r = A.buy(s, at(10), { id: 'menta' }, 'a');
  assert.ok(r.ok);
  assert.equal(s.home.wall, 'menta', 'messa subito');
  assert.equal(s.coins, 15);
  assert.equal(A.buy(s, at(10), { id: 'menta' }, 'a').ok, false, 'già vostra');
  assert.ok(A.setWall(s, at(11), { id: 'rosa' }, 'b').ok);
  assert.equal(s.home.wall, 'rosa');
  assert.ok(s.log.at(-1).text.includes('Bea ha cambiato la carta da parati'));
  assert.equal(A.buy(s, at(11), { id: 'scacchi' }, 'a').ok, false, '20 ghiande, ne avete 15');
  assert.ok(A.buy(s, at(11), { id: 'moquette' }, 'a').ok);
  assert.equal(s.home.floor, 'moquette');
  assert.ok(A.setFloor(s, at(12), { id: 'legno' }, 'a').ok);
  assert.equal(s.home.floor, 'legno');
  assert.equal(A.setFloor(s, at(12), { id: 'cotto' }, 'a').ok, false);
});

test('nascondigli e posto preferito dai mobili', () => {
  const s = couple();
  s.coins = 200;
  const spots0 = H.hideSpots(H.layoutOf(s));
  assert.ok(spots0.length >= 5 && spots0.length <= 6);
  for (const p of spots0) assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.label);
  A.buy(s, at(10), { id: 'cuscinone' }, 'a');
  A.buy(s, at(10), { id: 'tende_rosa' }, 'a');
  A.buy(s, at(10), { id: 'cesta_giochi' }, 'a');
  const spots = H.hideSpots(s.home);
  assert.ok(spots.length >= 5 && spots.length <= 6);
  assert.ok(spots.some(p => p.label === 'sotto il cuscino'));
  assert.equal(new Set(spots.map(p => p.label)).size, spots.length, 'niente doppioni');
  const fav = H.favourite(s.home, 'Gnocco');
  assert.ok(['cuscinone', 'cesta_giochi'].includes(fav.id));
  assert.equal(H.favourite(s.home, 'Gnocco').uid, fav.uid, 'sempre lo stesso');
});

test('lo stato resta JSON e la stanza si disegna', async () => {
  const s = couple();
  s.coins = 300;
  for (const id of ['nuvola', 'pouf', 'luna', 'lucine', 'orologio', 'tende_stelle', 'tappeto_stella', 'trenino']) assert.ok(A.buy(s, at(10), { id }, 'a').ok, id);
  A.buy(s, at(10), { id: 'lilla' }, 'b');
  A.buy(s, at(10), { id: 'cotto' }, 'b');
  const copy = JSON.parse(JSON.stringify(s));
  assert.deepEqual(copy.home, s.home);
  const art = await import('../js/art.js');
  const svg = art.roomMarkup(at(22), { home: s.home, weather: 'snow' });
  assert.ok(svg.includes('winClip') && svg.includes('snowwin'), 'meteo ancora alla finestra');
  assert.ok(svg.includes('lampG'));
  assert.ok(!art.roomMarkup(at(10), {}).includes('undefined'));
  assert.ok(!svg.includes('undefined') && !svg.includes('NaN'));
});

test('passando dal server: azioni "home.*" e argomenti nell\'evento', async () => {
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Marco', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Giulia', color: '#e23d78' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  room.state.coins = 50;
  const r = await handleRoom(room, 'act', b, { type: 'home.buy', args: { id: 'lampada_fungo' } }, []);
  assert.equal(r.status, 200);
  assert.equal(r.body.result.ok, true);
  assert.equal(r.event.type, 'home.buy');
  assert.equal(r.event.args.id, 'lampada_fungo');
  assert.equal(room.state.coins, 50 - H.ITEMS.lampada_fungo.price);
  const msgs = room.eventAlerts(r.event, []);
  assert.ok(msgs.some(m => m.pid === a.pid && m.body.includes('Giulia')));
  const mv = await handleRoom(room, 'act', a, { type: 'home.place', args: { uid: r.body.result.uid, x: 120, y: 470 } }, []);
  assert.equal(mv.body.result.ok, true);
  assert.equal(room.state.home.items.find(i => i.uid === r.body.result.uid).x, 120);
});
