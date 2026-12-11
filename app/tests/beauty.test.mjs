// Trucco e sfilate: regole.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../js/sim.js';
import { FEATURES } from '../js/features/index.js';
import BT, * as B from '../js/features/beauty.js';
import photos, { snapshotOf } from '../js/features/photos.js';
import * as R from '../js/rarity.js';

const at = (h, m = 0, d = 15, mo = 0) => new Date(2026, mo, d, h, m).getTime();
function hatched(seed = 5, t = at(9)) {
  const s = S.newGame(t, seed);
  S.addPlayer(s, t, 'a', 'Ale');
  S.addPlayer(s, t, 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, t, 1000, 'a'); S.warmEgg(s, t, 1000, 'b'); }
  S.hatch(s, t, 'Gnocco', 'a');
  s.coins = 1000;
  return s;
}
const act = (s, t, name, args, by = 'a') => { S.advance(s, t); s.pet.asleep = false; s.pet.sick = false; s.pet.energy = Math.max(s.pet.energy, 80); return BT.actions[name](s, t, args, by); };
const LOOK = { v: { blush: 'fragola', shadow: 'lilla', lips: 'ciliegia' }, m: [['stelline', 40, 90], ['neo', 70, 85]] };

test('il modulo è registrato, con azioni e tick', () => {
  assert.ok(FEATURES.includes(BT));
  assert.equal(BT.id, 'beauty');
  for (const k of ['buy', 'apply', 'clear', 'show', 'vote']) assert.equal(typeof BT.actions[k], 'function');
  assert.ok(S.tickHooks.includes(BT.tick));
  assert.ok(S.visitHooks.includes(BT.onVisit));
});

test('catalogo: prezzi nelle fasce di BALANCE.md, un solo leggendario, rarità di stagione', () => {
  const band = { [R.COMMON]: [6, 15], [R.UNCOMMON]: [16, 40], [R.RARE]: [45, 90], [R.VERY_RARE]: [120, 150], [R.LEGENDARY]: [260, 320] };
  let legends = 0;
  for (const [id, d] of Object.entries(B.PRODUCTS)) {
    assert.ok(B.KINDS[d.kind], id);
    if (d.starter) { assert.equal(d.price, 0); continue; }
    const r = B.rarityOf(id), [lo, hi] = band[r];
    assert.ok(d.price >= lo && d.price <= hi, `${id}: ${d.price} fuori dalla fascia ${r}`);
    if (r === R.LEGENDARY) legends++;
  }
  assert.equal(legends, 1);
  assert.equal(B.rarityOf('polvere'), R.LEGENDARY);
  assert.ok(Object.values(B.PRODUCTS).some(d => d.months && B.rarityOf(Object.keys(B.PRODUCTS).find(k => B.PRODUCTS[k] === d)) === R.RARE));
});

test('comprare: zampette, una volta sola, solo quando è in vendita', () => {
  const s = hatched(), t = at(10);
  s.coins = 30;
  const r = act(s, t, 'buy', { id: 'fragola' });
  assert.ok(r.ok, r.say);
  assert.equal(s.coins, 20);
  assert.ok(B.owns(s, 'fragola'));
  assert.equal(s.beauty.owned.fragola.by, 'a');
  assert.equal(act(s, t, 'buy', { id: 'fragola' }, 'b').ok, false, 'già nel beauty case');
  assert.equal(act(s, t, 'buy', { id: 'boh' }).ok, false);
  assert.equal(act(s, t, 'buy', { id: 'pesca' }).ok, false, 'il fard pesca c\'è già, gratis');
  assert.ok(B.owns(s, 'pesca'));
  s.coins = 5;
  assert.equal(act(s, t, 'buy', { id: 'lilla' }).ok, false, 'non bastano le zampette');
  assert.equal(s.coins, 5);
  // di stagione: la zucchetta solo a ottobre
  s.coins = 500;
  assert.equal(act(s, t, 'buy', { id: 'zucca' }).ok, false);
  const oct = at(10, 0, 15, 9);
  assert.ok(B.inShop(s, oct, 'zucca'));
  assert.ok(act(s, oct, 'buy', { id: 'zucca' }).ok);
});

test('la Polvere di stelle si trova una settimana su sei, mai insieme al leggendario della vetrina', async () => {
  const { showcase } = await import('../js/features/shop.js');
  const s = hatched();
  let yes = 0, clash = 0;
  for (let w = 0; w < 48; w++) {
    const t = at(12, 0, 5) + w * 7 * S.DAY;
    if (B.legendWeek(s, t)) {
      yes++;
      assert.ok(B.inShop(s, t, 'polvere'));
      if (showcase(s, t).items.some(x => x.rarity === R.LEGENDARY)) clash++;
    } else assert.ok(!B.inShop(s, t, 'polvere'));
  }
  assert.equal(yes, 8);
  assert.equal(clash, 0);
});

test('truccare: solo prodotti vostri, zone giuste, posizioni nell\'area, quantità limitate', () => {
  const s = hatched(), t = at(10);
  for (const id of ['fragola', 'lilla', 'ciliegia', 'stelline', 'neo', 'lentiggini']) assert.ok(act(s, t, 'buy', { id }).ok);
  const r = act(s, t + 1000, 'apply', { look: {
    v: { blush: 'fragola', shadow: 'lilla', lips: 'lilla', liner: 'codina', nails: 'boh' },
    m: [['stelline', 500, -20], ['neo', 60, 70], ['neo', 50, 70], ['polvere', 50, 50], ['fragola', 50, 50], ['x'], 'ciao', ['stelline', 'a', 3],
      ...Array.from({ length: 40 }, (_, i) => ['lentiggini', 30 + i, 60]), ...Array.from({ length: 12 }, () => ['stelline', 50, 60])],
  } });
  assert.ok(r.ok, r.say);
  const look = s.beauty.look;
  assert.deepEqual(look.v, { blush: 'fragola', shadow: 'lilla' }, 'labbra sbagliate, eyeliner non vostro, smalto inesistente: via');
  assert.deepEqual(look.m[0], ['stelline', B.AREA.x1, B.AREA.y0], 'posizione riportata nell\'area');
  assert.equal(look.m.filter(e => e[0] === 'neo').length, 1, 'un neo solo');
  assert.ok(!look.m.some(e => e[0] === 'polvere' || e[0] === 'fragola'));
  assert.equal(look.m.filter(e => e[0] === 'stelline').length, B.KINDS.sticker.max);
  assert.equal(look.m.filter(e => e[0] === 'lentiggini').length, B.KINDS.glitter.max);
  assert.ok(look.m.length <= B.MAX_MARKS);
  assert.ok(JSON.stringify(look).length < 1200);
  assert.ok(s.firsts.trucco);
  // niente di valido = strucca
  const c = act(s, t + 2000, 'apply', { look: { v: { blush: 'boh' } } });
  assert.ok(c.ok);
  assert.equal(s.beauty.look, null);
  // mentre dorme no
  assert.ok(act(s, t + 3000, 'apply', { look: LOOK }).ok);
  s.pet.asleep = true;
  assert.equal(BT.actions.apply(s, t + 4000, { look: LOOK }, 'a').ok, false);
});

test('struccalo', () => {
  const s = hatched(), t = at(10);
  act(s, t, 'buy', { id: 'fragola' });
  act(s, t, 'apply', { look: { v: { blush: 'fragola' } } });
  assert.ok(B.currentLook(s));
  const r = act(s, t + 1000, 'clear', {});
  assert.ok(r.ok);
  assert.equal(B.currentLook(s), null);
  assert.equal(s.beauty.washed.why, 'clear');
  assert.ok(act(s, t + 2000, 'clear', {}).ok, 'già struccato: va bene lo stesso');
});

test('il bagno lava via il trucco (lo vede il tick), e da solo sbiadisce dopo due giorni', () => {
  const s = hatched(), t = at(10);
  act(s, t, 'buy', { id: 'fragola' });
  assert.ok(act(s, t, 'apply', { look: { v: { blush: 'fragola' } } }).ok);
  S.advance(s, t + 30 * S.MIN);
  assert.ok(B.currentLook(s), 'niente bagno: resta');
  S.scrub(s, t + 31 * S.MIN, 100);
  S.finishBath(s, t + 31 * S.MIN, 500, 'b');
  S.advance(s, t + 33 * S.MIN);
  assert.equal(B.currentLook(s), null);
  assert.equal(s.beauty.washed.why, 'bath');
  assert.ok(s.log.some(e => e.kind === 'beauty' && /bagno/.test(e.text)));
  // un bagno di prima non conta
  const t2 = t + 40 * S.MIN;
  assert.ok(act(s, t2, 'apply', { look: { v: { blush: 'fragola' } } }).ok);
  S.advance(s, t2 + 10 * S.MIN);
  assert.ok(B.currentLook(s), 'il bagno era prima del trucco');
  S.advance(s, t2 + B.LOOK_TTL + S.MIN);
  assert.equal(B.currentLook(s), null);
  assert.equal(s.beauty.washed.why, 'time');
});

test('sfilata: abito solo dall\'armadio, trucco del momento, limiti', () => {
  const s = hatched(), t = at(10);
  s.wardrobe = { owned: { fiocco: { by: 'a', at: t }, cuori: { by: 'b', at: t, gift: true } }, wearing: { testa: 'fiocco', collo: null, viso: null } };
  act(s, t, 'buy', { id: 'fragola' });
  act(s, t, 'apply', { look: { v: { blush: 'fragola' } } });
  const before = JSON.stringify(s.wardrobe);
  const coins = s.coins;
  const r = act(s, t + 1000, 'show', { outfit: { testa: 'mago', collo: 'cuori', viso: 'sole' }, music: 'disco' });
  assert.ok(r.ok, r.say);
  const sh = r.show;
  assert.deepEqual(sh.outfit, { testa: null, collo: 'cuori', viso: null }, 'solo cose vostre');
  assert.deepEqual(sh.look.v, { blush: 'fragola' });
  assert.equal(sh.music, 'disco');
  assert.equal(sh.by, 'a');
  assert.equal(sh.score, null);
  assert.equal(JSON.stringify(s.wardrobe), before, 'l\'armadio non si tocca');
  assert.equal(s.coins, coins + B.SHOW.showCoins);
  assert.ok(s.firsts.sfilata);
  // senza abito: quello che ha addosso; musica strana: pop
  const r2 = act(s, t + 2000, 'show', { music: 'heavy metal' });
  assert.deepEqual(r2.show.outfit, { testa: 'fiocco', collo: null, viso: null });
  assert.equal(r2.show.music, 'pop');
  // stanco, dorme, troppe al giorno
  s.pet.energy = 5;
  assert.equal(BT.actions.show(s, t + 3000, {}, 'a').ok, false);
  s.pet.asleep = true; s.pet.energy = 90;
  assert.equal(BT.actions.show(s, t + 3000, {}, 'a').ok, false);
  for (let i = 2; i < B.SHOW.perDay; i++) assert.ok(act(s, t + 4000 + i, 'show', {}).ok);
  assert.equal(act(s, t + 9000, 'show', {}).ok, false, 'basta per oggi');
  assert.ok(act(s, at(10, 0, 16), 'show', {}).ok, 'il giorno dopo sì');
});

test('voti: non la propria, un voto solo, da 1 a 5 cuori; punteggio e premi', () => {
  const s = hatched(), t = at(10);
  const sh = act(s, t, 'show', {}).show;
  assert.equal(act(s, t + 1, 'vote', { id: sh.id, hearts: 5 }, 'a').ok, false, 'la propria no');
  assert.equal(act(s, t + 1, 'vote', { id: sh.id, hearts: 9 }, 'b').ok, false);
  assert.equal(act(s, t + 1, 'vote', { id: sh.id, hearts: 0 }, 'b').ok, false);
  assert.equal(act(s, t + 1, 'vote', { id: 999, hearts: 3 }, 'b').ok, false);
  assert.equal(act(s, t + 1, 'vote', { id: sh.id, hearts: 3 }, 'zz').ok, false, 'solo chi è nel nido');
  assert.deepEqual(B.toVote(s, 'b').map(x => x.id), [sh.id]);
  assert.deepEqual(B.toVote(s, 'a'), []);
  assert.equal(BT.onVisit(s, t, 'b'), 'C\'è una sfilata da votare nel Diario!');
  const r = act(s, t + 2, 'vote', { id: sh.id, hearts: 5 }, 'b');
  assert.ok(r.ok, r.say);
  const saved = B.findShow(s, sh.id);
  assert.equal(saved.votes.b, 5);
  assert.equal(saved.score, 5 + saved.bonus);
  assert.ok(saved.awards.includes('applausi'));
  assert.ok(saved.awards.includes('debutto'), 'la prima sfilata');
  assert.equal(act(s, t + 3, 'vote', { id: sh.id, hearts: 1 }, 'b').ok, false, 'un voto solo');
  assert.equal(saved.votes.b, 5);
  assert.deepEqual(B.toVote(s, 'b'), []);
  assert.equal(BT.onVisit(s, t, 'b'), null);
  assert.ok(s.firsts['sfilata.cinque']);
  // la seconda non è più un debutto; un voto basso consola
  const sh2 = act(s, t + 10, 'show', {}, 'b').show;
  const r2 = act(s, t + 11, 'vote', { id: sh2.id, hearts: 1 }, 'a');
  assert.ok(r2.ok);
  assert.ok(!r2.awards.includes('debutto'));
  assert.ok(r2.awards.includes('coraggio'));
});

test('coerenza di stile: deterministica, colori in tinta, stagione, look completo', () => {
  const full = { testa: 'fiocco', collo: 'cuori', viso: 'cuore' };
  const pink = { v: { blush: 'fragola', lips: 'gloss', nails: 'pois' }, m: [] };
  const c = B.coherence(full, pink, 'spring');
  assert.deepEqual(c.tags, ['tinta', 'completo']);
  assert.equal(c.bonus, 3);
  assert.equal(c.tone, 'rosa');
  assert.deepEqual(B.coherence(full, pink, 'spring'), c, 'sempre uguale');
  assert.equal(B.coherence({ testa: null, collo: null, viso: null }, null, 'spring').bonus, 0);
  const winter = B.coherence({ testa: 'natale', collo: 'sciarpa', viso: null }, { v: { lips: 'ciliegia' }, m: [] }, 'winter');
  assert.ok(winter.tags.includes('stagione') && winter.tags.includes('tinta'));
  assert.equal(winter.bonus, 3);
  assert.ok(!B.coherence({ testa: 'natale', collo: 'sciarpa', viso: null }, null, 'summer').tags.includes('stagione'));
  assert.ok(B.coherence(full, pink, 'spring').bonus <= B.MAX_BONUS);
  // il punteggio: media dei cuori + bonus, sempre lo stesso
  const sh = { votes: { b: 4 }, bonus: 3, tags: ['tinta'], look: { v: {}, m: [['polvere', 50, 50]] } };
  assert.equal(B.scoreOf(sh), 7);
  assert.deepEqual(B.awardsOf(sh), ['stella', 'tinta', 'polvere']);
  assert.equal(B.scoreOf({ votes: {} }), null);
});

test('due sfilate uguali danno lo stesso risultato (niente caso)', () => {
  const run = () => {
    const s = hatched(9), t = at(10);
    s.wardrobe = { owned: { fiocco: { by: 'a', at: t } }, wearing: { testa: 'fiocco', collo: null, viso: null } };
    act(s, t, 'buy', { id: 'fragola' });
    act(s, t, 'apply', { look: { v: { blush: 'fragola' } } });
    const sh = act(s, t + 1, 'show', { music: 'jazz' }).show;
    const r = act(s, t + 2, 'vote', { id: sh.id, hearts: 4 }, 'b');
    return JSON.stringify([r, s.beauty, s.coins, s.pet.mood]);
  };
  assert.equal(run(), run());
});

test('tetti: zampette al giorno e sfilate salvate', () => {
  const s = hatched(), t0 = at(9);
  let day = t0, earned = 0;
  for (let d = 0; d < 6; d++) {
    day = at(9, 0, 15 + d);
    for (let i = 0; i < B.SHOW.perDay; i++) {
      const r = act(s, day + i * 1000, 'show', {});
      earned += r.coins || 0;
      if (r.show) earned += act(s, day + i * 1000 + 1, 'vote', { id: r.show.id, hearts: 5 }, 'b').coins || 0;
    }
    assert.ok(s.beauty.coins <= B.SHOW.dailyCoins);
  }
  assert.equal(earned, 6 * B.SHOW.dailyCoins, 'mai più del tetto al giorno');
  assert.ok(s.beauty.shows.length <= B.SHOW.maxShows);
  assert.equal(s.beauty.shows.length, B.SHOW.maxShows);
  const ids = s.beauty.shows.map(x => x.id);
  assert.deepEqual(ids, [...ids].sort((a, b) => a - b), 'restano le più nuove');
  assert.equal(ids[ids.length - 1], 6 * B.SHOW.perDay);
});

test('foto: il trucco entra nella foto; in passerella anche l\'abito della sfilata', () => {
  const s = hatched(), t = at(10);
  s.wardrobe = { owned: { fiocco: { by: 'a', at: t }, papillon: { by: 'a', at: t } }, wearing: { testa: 'fiocco', collo: null, viso: null } };
  act(s, t, 'buy', { id: 'fragola' });
  act(s, t, 'buy', { id: 'neo' });
  act(s, t, 'apply', { look: { v: { blush: 'fragola' }, m: [['neo', 60, 70]] } });
  const ph = snapshotOf(s, t + 1000, { expr: 'happy' }, 'a');
  assert.deepEqual(ph.look, { v: { blush: 'fragola' }, m: [['neo', 60, 70]] });
  assert.equal(ph.runway, undefined);
  const sh = act(s, t + 2000, 'show', { outfit: { testa: null, collo: 'papillon', viso: null } }).show;
  act(s, t + 3000, 'clear', {});
  const r = photos.actions.take(s, t + 4000, { expr: 'love', x: 195, y: 470, show: sh.id, caption: 'In passerella' }, 'a');
  assert.ok(r.ok, r.say);
  const saved = s.photos.list.find(p => p.id === r.id);
  assert.deepEqual(saved.wear, { testa: null, collo: 'papillon', viso: null });
  assert.deepEqual(saved.look.v, { blush: 'fragola' }, 'il trucco della sfilata, anche se adesso è struccato');
  assert.equal(saved.runway, 1);
  // troppo tardi: è una foto normale
  const late = snapshotOf(s, t + 2000 + B.SHOW.photoWindow + S.MIN, { show: sh.id }, 'a');
  assert.equal(late.runway, undefined);
  assert.equal(late.look, undefined);
});

test('tutto lo stato è JSON e i risultati pure', () => {
  const s = hatched(), t = at(10);
  act(s, t, 'buy', { id: 'lentiggini' });
  const r1 = act(s, t, 'apply', { look: { v: { blush: 'pesca' }, m: [['lentiggini', 50, 60]] } });
  const r2 = act(s, t + 1, 'show', {});
  const r3 = act(s, t + 2, 'vote', { id: r2.show.id, hearts: 2 }, 'b');
  for (const x of [s.beauty, r1, r2, r3]) assert.deepEqual(JSON.parse(JSON.stringify(x)), x);
  const notes = BT.notify(s, { type: 'beauty.show', by: 'a', result: r2 }, ['b']);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].pid, 'b');
  assert.equal(BT.notify(s, { type: 'beauty.vote', by: 'b', result: r3 }, ['a']).length, 1);
  assert.deepEqual(BT.notify(s, { type: 'beauty.buy', by: 'a', result: { ok: true } }, ['b']), []);
});

test('le regole non usano Math.random né Date.now', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../js/features/beauty.js', import.meta.url), 'utf8');
  assert.ok(!/Math\.random|Date\.now/.test(src));
});
