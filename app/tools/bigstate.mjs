// Costruisce lo stato di un nido "vissuto" per mesi, giocando davvero con le azioni dei moduli
// (attraverso Room e handleRoom, come fanno i telefoni), e misura quanto pesa ogni parte dello stato.
// Uso: node tools/bigstate.mjs [giorni]   (di base 182, circa sei mesi)
// Zampette e dispensa vengono rabboccate ogni giorno: qui interessa la forma dello stato, non l'economia.
import { Room, handleRoom, makeCode } from '../server/core.js';
import * as S from '../js/sim.js';
import { DESTS } from '../js/features/walk.js';
import { GIFTS } from '../js/features/duo.js';
import { TRICKS } from '../js/features/tricks.js';
import { ITEMS as WITEMS } from '../js/features/wardrobe.js';

function lcg(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 16807) % 2147483647) - 1) / 2147483646; }

export async function buildBigState({ days = 182, seed = 11 } = {}) {
  const r = lcg(seed);
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Ale', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Bea', color: '#e23d78' }, []);
  const b = { pid: j.body.pid, token: j.body.token };
  const both = [a, b];
  const fails = {};
  const act = async (who, type, args = {}) => {
    const res = await handleRoom(room, 'act', who, { type, args }, []);
    const rr = res.body && res.body.result;
    if (res.status !== 200 || (rr && rr.ok === false)) fails[type] = (res.body.error || (rr && rr.say) || '?');
    return res;
  };
  const jump = (h) => { room.data.devOffset = (room.data.devOffset || 0) + h * S.HOUR; };
  // Si parte da un mattino alle 8 (ora di Roma).
  jump(((8 - S.hourOf(room.now(), 'Europe/Rome')) + 24) % 24);
  for (let i = 0; i < 12; i++) for (const w of both) await act(w, 'warm', { ms: 3000 });
  await act(b, 'hatch', { name: 'Gnocco' });

  const wardrobe = Object.keys(WITEMS);
  for (let d = 0; d < days; d++) {
    room.state.coins = Math.max(room.state.coins, 60);
    for (const w of both) room.visit(w.pid);
    // mattina: si accende la luce
    if (room.state.pet && room.state.pet.lightsOff) await act(a, 'lights');
    for (const f of ['mela', 'latte', 'zuppa', 'fragole']) room.state.pantry[f] = Math.max(room.state.pantry[f] || 0, 4); // la spesa fatta
    await act(a, 'feed', { food: 'mela' });
    if (room.state.phase !== 'pet') { await act(a, 'newEgg'); for (let i = 0; i < 12; i++) for (const w of both) await act(w, 'warm', { ms: 3000 }); await act(b, 'hatch', { name: 'Gnocco' }); }
    for (const w of both) await act(w, 'duo.answer', { text: `Risposta del giorno ${d} di ${w === a ? 'Ale' : 'Bea'}: ${'una cosa bella, '.repeat(1 + Math.floor(r() * 5))}` });
    await act(b, 'play');
    await act(a, 'pet');
    while (room.state.pet && room.state.pet.poops && room.state.pet.poops.length) { const res = await act(b, 'poop', { i: 0 }); if (!res.body.result || res.body.result.ok === false) break; }
    if (room.state.pet && room.state.pet.sick) await act(a, 'medicine');
    jump(2);
    // una passeggiata, poi la foto
    await act(b, 'walk.start', { dest: DESTS[Math.floor(r() * DESTS.length)].id });
    jump(1);
    await act(b, 'walk.call');
    await act(a, 'photos.take', { expr: 'happy', x: 120 + Math.floor(r() * 150), y: 470, caption: r() < 0.6 ? `Giorno ${d}, che bella giornata insieme` : '' });
    if (r() < 0.3) await act(b, 'photos.take', { expr: 'love', x: 200, y: 470, caption: 'Che tenero' });
    await act(a, 'tricks.try', { trick: TRICKS[0].id, gesture: TRICKS[0].gesture });
    await act(b, 'bubbles.play', { popped: 20 });
    await act(a, 'hide.result', { mode: 'seek', tries: 3 });
    await act(b, 'xylo.play', { count: 12 });
    if (r() < 0.4) await act(a, 'wardrobe.buy', { id: wardrobe[Math.floor(r() * wardrobe.length)] });
    jump(3);
    // pomeriggio: bagno, cucina, sfilata, bigliettino, regalo
    await act(a, 'feed', { food: 'zuppa' });
    await act(b, 'bath', { amount: 100, scrubbed: 400 });
    await act(a, 'cook.make', { ingredients: ['mela', 'latte'] });
    const sh = await act(a, 'beauty.show', { outfit: {}, music: 'pop' });
    if (sh.body.result && sh.body.result.ok) await act(b, 'beauty.vote', { id: sh.body.result.id || (room.state.beauty && room.state.beauty.shows.at(-1).id), hearts: 1 + Math.floor(r() * 5) });
    if (r() < 0.5) await act(b, 'note', { text: `Un bigliettino del giorno ${d}: ti penso!` });
    if (r() < 0.25) { await act(a, 'duo.gift', { kind: GIFTS[Math.floor(r() * GIFTS.length)].id, message: 'Per te, con tanto affetto' }); }
    const g = room.state.duo && (room.state.duo.gifts || []).find(x => !x.opened && x.to === b.pid);
    if (g) await act(b, 'duo.open', { id: g.id });
    jump(4);
    await act(b, 'feed', { food: 'latte' });
    await act(a, 'play');
    jump(4);
    // sera: a letto
    await act(a, 'feed', { food: 'fragole' });
    if (room.state.pet && !room.state.pet.lightsOff) await act(b, 'lights');
    jump(10);
    room.view([]);
  }
  return { room, a, b, fails };
}

// Peso in byte (JSON) di ogni ramo dello stato, dal più pesante.
export function sizes(state, depth = 2) {
  const out = [];
  const walk = (v, path, d) => {
    const n = JSON.stringify(v === undefined ? null : v).length;
    out.push([path.join('.'), n]);
    if (d < depth && v && typeof v === 'object' && !Array.isArray(v)) for (const [k, x] of Object.entries(v)) walk(x, [...path, k], d + 1);
  };
  for (const [k, v] of Object.entries(state)) walk(v, [k], 1);
  return out.sort((x, y) => y[1] - x[1]);
}

if (process.argv[1] && process.argv[1].endsWith('bigstate.mjs')) {
  const days = +process.argv[2] || 182;
  const t0 = Date.now();
  const { room } = await buildBigState({ days });
  const ev = { type: 'play', by: 'x', at: 0 };
  const view = room.view([]);
  const full = JSON.stringify({ ...view, state: room.state, event: ev }).length;
  console.log(`${days} giorni simulati in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log('rami più pesanti (byte):');
  for (const [p, n] of sizes(room.state).slice(0, 16)) console.log(`  ${String(n).padStart(7)}  ${p}`);
  console.log(`stato intero: ${JSON.stringify(room.state).length} byte`);
  const slim = JSON.stringify({ ...view, event: ev }).length;
  console.log('stato leggero (quello che viaggia), rami più pesanti (byte):');
  for (const [p, n] of sizes(view.state, 1).slice(0, 10)) console.log(`  ${String(n).padStart(7)}  ${p}`);
  console.log('archivio:', JSON.stringify(view.state.archived));
  console.log(`broadcast tipico: prima ${full} byte, ora ${slim} byte (${Math.round(100 * slim / full)}%)`);
}
