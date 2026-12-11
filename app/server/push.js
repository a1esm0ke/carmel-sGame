// Notifiche Web Push senza librerie: firma VAPID (ES256) e cifratura aes128gcm (RFC 8291).
// Usa solo WebCrypto, quindi funziona uguale in Node e su Cloudflare.
const te = new TextEncoder();
const subtle = crypto.subtle;

export const b64u = {
  enc(buf) {
    let s = '';
    for (const x of new Uint8Array(buf)) s += String.fromCharCode(x);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    let s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return Uint8Array.from(atob(s), c => c.charCodeAt(0));
  },
};

export const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((a, b) => a + b.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

export async function makeVapidKeys() {
  const kp = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    privateJwk: await subtle.exportKey('jwk', kp.privateKey),
    publicKey: b64u.enc(await subtle.exportKey('raw', kp.publicKey)),
  };
}

export async function vapidHeader(endpoint, keys, subject) {
  const aud = new URL(endpoint).origin;
  const part = (o) => b64u.enc(te.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })}`;
  const key = await subtle.importKey('jwk', keys.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(unsigned));
  return `vapid t=${unsigned}.${b64u.enc(sig)}, k=${keys.publicKey}`;
}

export async function hkdf(salt, ikm, info, bytes) {
  const key = await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

export async function encrypt(sub, text) {
  const uaPublic = b64u.dec(sub.keys.p256dh);
  const authSecret = b64u.dec(sub.keys.auth);
  const as = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await subtle.exportKey('raw', as.publicKey));
  const uaKey = await subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256));
  const ikm = await hkdf(authSecret, shared, concat(te.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(te.encode(text), new Uint8Array([2]))));
  const header = new Uint8Array(21 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  header.set(asPublic, 21);
  return concat(header, ct);
}

// Manda una notifica a un abbonamento. Ritorna { status, gone } (gone: l'abbonamento non vale più).
export async function sendPush(sub, payload, keys, opts = {}) {
  let body;
  // chiavi dell'abbonamento che non si possono usare (p256dh fuori dalla curva): non funzionerà mai, va tolto
  try { body = await encrypt(sub, JSON.stringify(payload)); } catch { return { status: 0, gone: true }; }
  const headers = {
    Authorization: await vapidHeader(sub.endpoint, keys, opts.subject || 'mailto:nido@example.com'),
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: String(opts.ttl || 6 * 3600),
    Urgency: opts.urgency || 'high',
  };
  if (opts.topic) headers.Topic = opts.topic;
  try {
    const r = await (opts.fetch || fetch)(sub.endpoint, { method: 'POST', headers, body });
    return { status: r.status, gone: r.status === 404 || r.status === 410 };
  } catch {
    return { status: 0, gone: false };
  }
}

// Solo endpoint dei servizi push veri (niente indirizzi interni o a caso).
const PUSH_HOSTS = ['web.push.apple.com', 'fcm.googleapis.com', 'push.services.mozilla.com', 'notify.windows.com'];
export function validSubscription(sub) {
  try {
    const u = new URL(sub.endpoint);
    const okHost = PUSH_HOSTS.some(h => u.hostname === h || u.hostname.endsWith('.' + h));
    return u.protocol === 'https:' && okHost && sub.keys && b64u.dec(sub.keys.p256dh).length === 65 && b64u.dec(sub.keys.auth).length === 16;
  } catch {
    return false;
  }
}
