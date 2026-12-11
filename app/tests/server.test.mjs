import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, handleRoom, makeCode, normCode } from '../server/core.js';

async function nest() {
  const { room, creds: a } = await Room.create(makeCode(), { name: 'Marco', color: '#3d7bff', tz: 'Europe/Rome' }, true);
  const j = await handleRoom(room, 'join', {}, { name: 'Giulia', color: '#e23d78' }, []);
  assert.equal(j.status, 200);
  return { room, a, b: { pid: j.body.pid, token: j.body.token } };
}

test('codici leggibili e normalizzati', () => {
  const c = makeCode();
  assert.match(c, /^[A-Z2-9]{6}$/);
  assert.equal(normCode(' ab-c 12x '), 'ABC12X');
});

test('un terzo non può entrare, uno sconosciuto non può agire', async () => {
  const { room } = await nest();
  assert.equal((await handleRoom(room, 'join', {}, { name: 'Terzo' }, [])).status, 409);
  assert.equal((await handleRoom(room, 'act', { pid: 'x', token: 'y' }, { type: 'pet' }, [])).status, 403);
});

test('i segreti non finiscono mai nello stato mandato ai telefoni', async () => {
  const { room, a } = await nest();
  const v = await handleRoom(room, 'view', a, {}, []);
  assert.ok(!JSON.stringify(v.body).includes(a.token));
  assert.ok(v.body.vapidKey);
  assert.ok(!JSON.stringify(v.body).includes(room.data.vapid.privateJwk.d));
});

test('dall\'uovo al cucciolo, in due, passando dal server', async () => {
  const { room, a, b } = await nest();
  for (let i = 0; i < 12; i++) {
    await handleRoom(room, 'act', a, { type: 'warm', args: { ms: 3000 } }, []);
    await handleRoom(room, 'act', b, { type: 'warm', args: { ms: 3000 } }, []);
  }
  assert.equal(room.state.egg.ready, true);
  const h = await handleRoom(room, 'act', b, { type: 'hatch', args: { name: 'Gnocco' } }, []);
  assert.equal(h.body.result.ok, true);
  assert.equal(room.state.pet.name, 'Gnocco');
  const f = await handleRoom(room, 'act', a, { type: 'feed', args: { food: 'nonesiste' } }, []);
  assert.equal(f.status, 400);
  const p = await handleRoom(room, 'act', a, { type: 'play' }, []);
  assert.equal(p.event.by, a.pid);
  assert.equal(p.event.type, 'play');
});

test('gli strumenti di prova fanno avanzare il tempo', async () => {
  const { room, a } = await nest();
  const before = room.now();
  await handleRoom(room, 'dev', a, { jumpHours: 6 }, []);
  assert.ok(room.now() - before >= 6 * 36e5 - 1000);
});

test('la città del meteo: si cerca, si arrotonda, e il meteo arriva nello stato', async () => {
  const { room, a } = await nest();
  const real = globalThis.fetch;
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    if (String(url).includes('geocoding')) return { ok: true, json: async () => ({ results: [{ name: 'Milano', admin1: 'Lombardia', latitude: 45.46427, longitude: 9.18951 }] }) };
    return { ok: true, json: async () => ({ current: { temperature_2m: 7.4, weather_code: 63, is_day: 1 } }) };
  };
  try {
    const r = await handleRoom(room, 'place', a, { query: 'Milano' }, []);
    assert.equal(r.status, 200);
    assert.deepEqual(room.state.place, { name: 'Milano', region: 'Lombardia', lat: 45.46, lon: 9.19 });
    assert.equal(room.state.weather.kind, 'rain');
    assert.equal(room.state.weather.temp, 7);
    assert.ok(asked[1].includes('latitude=45.46'), 'al meteo va solo la posizione arrotondata');
  } finally {
    globalThis.fetch = real;
  }
});
