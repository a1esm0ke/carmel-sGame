// Notifiche: cifratura (decifrata qui come farebbe il telefono), firma VAPID, turni e avvisi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { b64u, concat, encrypt, hkdf, makeVapidKeys, vapidHeader, sendPush, validSubscription } from '../server/push.js';
import * as S from '../js/sim.js';
import * as D from '../js/duty.js';

const te = new TextEncoder();
const subtle = crypto.subtle;

// Un finto telefono: le sue chiavi e la decifratura RFC 8291.
async function fakeBrowser() {
  const kp = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const pub = new Uint8Array(await subtle.exportKey('raw', kp.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const sub = { endpoint: 'https://web.push.apple.com/abc', keys: { p256dh: b64u.enc(pub), auth: b64u.enc(auth) } };
  async function decrypt(body) {
    const salt = body.slice(0, 16), idlen = body[20], asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
    const asKey = await subtle.importKey('raw', asPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: asKey }, kp.privateKey, 256));
    const ikm = await hkdf(auth, shared, concat(te.encode('WebPush: info\0'), pub, asPub), 32);
    const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
    const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
    const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
    const plain = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ct));
    assert.equal(plain[plain.length - 1], 2);
    return new TextDecoder().decode(plain.slice(0, -1));
  }
  return { sub, decrypt };
}

test('la notifica cifrata si decifra uguale sul telefono', async () => {
  const b = await fakeBrowser();
  const msg = JSON.stringify({ title: 'Gnocco ha fame', body: 'Cosa gli prepari? àèìòù' });
  const body = await encrypt(b.sub, msg);
  assert.equal(await b.decrypt(body), msg);
});

test('la firma VAPID è valida e dichiara il servizio giusto', async () => {
  const keys = await makeVapidKeys();
  const h = await vapidHeader('https://web.push.apple.com/xyz', keys, 'mailto:nido@example.com');
  const [, jwt, k] = h.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, keys.publicKey);
  const [hd, cl, sig] = jwt.split('.');
  const claims = JSON.parse(new TextDecoder().decode(b64u.dec(cl)));
  assert.equal(claims.aud, 'https://web.push.apple.com');
  const pub = await subtle.importKey('raw', b64u.dec(keys.publicKey), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, b64u.dec(sig), te.encode(`${hd}.${cl}`)));
});

test('sendPush manda le intestazioni giuste e riconosce gli abbonamenti scaduti', async () => {
  const b = await fakeBrowser();
  const keys = await makeVapidKeys();
  let seen;
  const fakeFetch = async (url, init) => { seen = init; return { status: 410 }; };
  const r = await sendPush(b.sub, { title: 'x' }, keys, { fetch: fakeFetch, topic: 'fame' });
  assert.equal(r.gone, true);
  assert.equal(seen.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(seen.headers.Topic, 'fame');
  assert.match(seen.headers.Authorization, /^vapid t=/);
  assert.equal(JSON.parse(await b.decrypt(seen.body)).title, 'x');
});

test('si accettano solo abbonamenti dei servizi push veri', async () => {
  const b = await fakeBrowser();
  assert.ok(validSubscription(b.sub));
  assert.ok(!validSubscription({ ...b.sub, endpoint: 'https://example.com/x' }));
  assert.ok(!validSubscription({ ...b.sub, endpoint: 'http://web.push.apple.com/x' }));
});

// ---------- turni e avvisi ----------
const at = (h, m = 0, d = 15) => new Date(2026, 0, d, h, m).getTime(); // fuso del PC: ok nei test

function couplePet() {
  const s = S.newGame(at(9), 5);
  S.addPlayer(s, at(9), 'a', 'Ale');
  S.addPlayer(s, at(9), 'b', 'Bea');
  for (let i = 0; i < 20; i++) { S.warmEgg(s, at(9), 1000, 'a'); S.warmEgg(s, at(9), 1000, 'b'); }
  S.hatch(s, at(9), 'Gnocco', 'a');
  s.quiet = { a: { off: true }, b: { off: true } };
  return s;
}

test('l\'avviso va a chi è di turno, poi passa all\'altro, senza ripetersi', () => {
  const s = couplePet();
  D.takeDuty(s, at(9), 'b');
  s.pet.full = 20;
  let m = D.checkAlerts(s, at(10));
  assert.deepEqual(m.map(x => x.pid), ['b']);
  assert.match(m[0].title, /fame/);
  assert.equal(D.checkAlerts(s, at(10, 5)).length, 0, 'niente doppioni');
  m = D.checkAlerts(s, at(10, 25));
  assert.deepEqual(m.map(x => x.pid), ['a']);
  assert.match(m[0].title, /aspetta ancora/);
  assert.equal(D.checkAlerts(s, at(11)).length, 0, 'e poi basta');
  s.pet.full = 80;
  D.checkAlerts(s, at(11, 5));
  assert.deepEqual(s.alerts, {}, 'risolto: si dimentica');
});

test('i turni fissi: mattina uno, sera l\'altro', () => {
  const s = couplePet();
  D.setSchedule(s, at(9), 'a', { day: 'a', night: 'b' });
  assert.equal(D.onDuty(s, at(9)), 'a');
  assert.equal(D.onDuty(s, at(20)), 'b');
  D.takeDuty(s, at(10), 'b');
  assert.equal(D.onDuty(s, at(11)), 'b', 'ci penso io vale fino al cambio');
  assert.equal(D.onDuty(s, at(16)), 'b');
  assert.equal(D.onDuty(s, at(10, 0, 16)), 'a', 'il giorno dopo si torna ai turni');
});

test('le ore di silenzio spostano l\'avviso all\'altro, o lo fanno aspettare', () => {
  const s = couplePet();
  D.takeDuty(s, at(9), 'a');
  s.quiet = { a: { from: 22, to: 8 }, b: { off: true } };
  s.pet.full = 20;
  s.pet.asleep = true; // niente "nanna" in mezzo
  assert.deepEqual(D.checkAlerts(s, at(23)).map(x => x.pid), ['b']);
  const s2 = couplePet();
  s2.quiet = { a: { from: 22, to: 8 }, b: { from: 22, to: 8 } };
  s2.pet.full = 20; s2.pet.asleep = true;
  assert.equal(D.checkAlerts(s2, at(23)).length, 0, 'tutti e due dormono: si aspetta');
  assert.ok(D.nextCheckAt(s2, at(23)) <= at(23, 15));
});

test('più bisogni insieme diventano una notifica sola', () => {
  const s = couplePet();
  s.pet.full = 20; s.pet.clean = 20;
  s.pet.poops.push({ x: .5, at: at(9) });
  const m = D.checkAlerts(s, at(10));
  assert.equal(m.length, 1);
  assert.match(m[0].body, /Inoltre/);
  assert.equal(m[0].badge, 3);
});

test('chi ha l\'app aperta non riceve notifiche, e c\'è un tetto al giorno', () => {
  const s = couplePet();
  D.takeDuty(s, at(9), 'a');
  s.pet.full = 20;
  assert.equal(D.checkAlerts(s, at(10), ['a']).length, 0);
  const s2 = couplePet();
  s2.notified = { a: { day: S.dateKey(at(10)), n: D.MAX_PER_DAY } };
  D.takeDuty(s2, at(9), 'a');
  s2.pet.full = 20;
  assert.equal(D.checkAlerts(s2, at(10)).length, 0);
});

test('il prossimo controllo arriva quando nasce un nuovo bisogno', () => {
  const s = couplePet();
  s.pet.full = 40;
  const next = D.nextCheckAt(s, at(10));
  assert.ok(next > at(10) && next < at(13), new Date(next).toString());
  const c = JSON.parse(JSON.stringify(s));
  S.advance(c, next);
  assert.ok(D.needsAt(c, next).includes('fame'));
});
