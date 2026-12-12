// Service worker di Nido.
// Sul sito vero l'app si apre dalla copia salvata: subito, anche con poco segnale (prima aspettava la rete per ogni file).
// Ogni pubblicazione cambia la versione: tools/stamp.mjs scrive qui sotto CACHE e l'elenco completo FILES. Il telefono
// scarica in background la versione nuova tutta intera e la usa dalla volta dopo (js/app.js ricarica una volta al ritorno
// nell'app). Mai file vecchi e nuovi mescolati. Sul PC (localhost) invece la rete prima, così ogni modifica si vede subito.
// <stamp> scritto da tools/stamp.mjs prima di ogni pubblicazione: non toccare a mano
const CACHE = 'nido-954b66438623';
const FILES = [
  './',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/archive.js',
  'js/art.js',
  'js/creatures/bongo.js',
  'js/creatures/brace.js',
  'js/creatures/briciola.js',
  'js/creatures/classiche-corpo.js',
  'js/creatures/classiche.js',
  'js/creatures/dino.js',
  'js/creatures/index.js',
  'js/creatures/kit.js',
  'js/creatures/lillo.js',
  'js/creatures/lupetto.js',
  'js/creatures/muschio.js',
  'js/creatures/nuove.js',
  'js/creatures/nuvola.js',
  'js/creatures/perla.js',
  'js/creatures/pigiamino.js',
  'js/creatures/pinna.js',
  'js/creatures/rocco.js',
  'js/creatures/stellino.js',
  'js/creatures/tartufo.js',
  'js/creatures/tic.js',
  'js/creatures/volt.js',
  'js/creatures/zigzag.js',
  'js/duty.js',
  'js/features/beauty.js',
  'js/features/blackjack.js',
  'js/features/bond.js',
  'js/features/bubbles.js',
  'js/features/burraco.js',
  'js/features/calendar.js',
  'js/features/collection.js',
  'js/features/cook.js',
  'js/features/duo.js',
  'js/features/events.js',
  'js/features/garden.js',
  'js/features/guide.js',
  'js/features/gym.js',
  'js/features/hide.js',
  'js/features/home.js',
  'js/features/index.js',
  'js/features/insieme.js',
  'js/features/levels.js',
  'js/features/life.js',
  'js/features/mind.js',
  'js/features/photos.js',
  'js/features/rare.js',
  'js/features/seasons.js',
  'js/features/secret.js',
  'js/features/shop.js',
  'js/features/story.js',
  'js/features/tricks.js',
  'js/features/tug.js',
  'js/features/walk.js',
  'js/features/wardrobe.js',
  'js/features/wheel.js',
  'js/features/xylo.js',
  'js/features/yard.js',
  'js/music.js',
  'js/rarity.js',
  'js/sim.js',
  'js/ui/beauty.js',
  'js/ui/blackjack.js',
  'js/ui/bond.js',
  'js/ui/bubbles.js',
  'js/ui/burraco.js',
  'js/ui/calendar.js',
  'js/ui/cards.js',
  'js/ui/chef.js',
  'js/ui/collection.js',
  'js/ui/cook.js',
  'js/ui/deck.js',
  'js/ui/duo.js',
  'js/ui/events.js',
  'js/ui/garden.js',
  'js/ui/guide.js',
  'js/ui/gym.js',
  'js/ui/hide.js',
  'js/ui/home.js',
  'js/ui/index.js',
  'js/ui/insieme.js',
  'js/ui/levels.js',
  'js/ui/life.js',
  'js/ui/mind.js',
  'js/ui/photos.js',
  'js/ui/rare.js',
  'js/ui/seasons.js',
  'js/ui/secret.js',
  'js/ui/shop.js',
  'js/ui/story.js',
  'js/ui/tricks.js',
  'js/ui/tug.js',
  'js/ui/tutorial.js',
  'js/ui/walk.js',
  'js/ui/wardrobe.js',
  'js/ui/wheel.js',
  'js/ui/xylo.js',
  'js/ui/yard.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
];
// </stamp>

const DEV = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);
const SHELL = './';

// Una risposta arrivata dopo un reindirizzamento (su Cloudflare /index.html rimanda a /) non si può dare a una
// navigazione: la si ricopia pulita prima di salvarla.
async function plain(r) {
  if (!r.redirected) return r;
  return new Response(await r.blob(), { status: r.status, statusText: r.statusText, headers: r.headers });
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    // Tutta la versione o niente: se un file non arriva l'installazione fallisce, resta in uso quella di prima e il
    // telefono riprova più tardi. Sul PC l'elenco può essere indietro (si aggiorna prima di pubblicare): non importa.
    await Promise.all(FILES.map(async (f) => {
      const r = await fetch(new Request(f, { cache: 'reload' }));
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      await c.put(f, await plain(r));
    })).catch((err) => { if (!DEV) throw err; });
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && k.startsWith('nido-')).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith('/api/')) return; // il nido vivo non si mette in cache
  e.respondWith(DEV ? fromNetwork(req) : fromCache(req, url));
});

// Sito vero: prima la copia della versione in uso (la pagina, anche con ?codice dell'invito, è sempre la stessa);
// quello che non c'è (un file fuori elenco) dalla rete.
async function fromCache(req, url) {
  const c = await caches.open(CACHE);
  const shell = req.mode === 'navigate' && (url.pathname.endsWith('/') || url.pathname.endsWith('/index.html'));
  const hit = await c.match(shell ? SHELL : req);
  if (hit) return hit;
  try { return await fetch(req); } catch { return offline(req); }
}

// Sul PC: la rete prima, la copia salvata se si è offline.
async function fromNetwork(req) {
  try {
    const res = await fetch(req);
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
    }
    return res;
  } catch {
    return (await caches.match(req)) || offline(req);
  }
}

// Senza rete e senza copia: una pagina riceve la pagina salvata (l'app si apre e mostra che è offline);
// un modulo, un foglio di stile o un'immagine ricevono un 503 vuoto, non index.html (che darebbe un errore di tipo MIME).
function offline(req) {
  if (req.mode === 'navigate') return caches.match(SHELL).then(r => r || offlineResponse());
  return offlineResponse();
}
const offlineResponse = () => new Response('', { status: 503, statusText: 'Offline', headers: { 'Cache-Control': 'no-store' } });

// ---------- notifiche ----------
// Ogni push deve mostrare subito una notifica, altrimenti iOS toglie il permesso.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Nido';
  e.waitUntil(Promise.all([
    self.registration.showNotification(title, {
      body: d.body || 'Il cucciolo ti cerca.',
      tag: d.tag || 'nido',
      renotify: true,
      icon: 'icons/icon-192.png',
      badge: 'icons/icon-192.png',
      data: { url: d.url || './' },
    }),
    self.navigator && 'setAppBadge' in self.navigator && d.badge ? self.navigator.setAppBadge(d.badge).catch(() => {}) : null,
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) if ('focus' in c) return c.focus();
    return self.clients.openWindow(e.notification.data && e.notification.data.url || './');
  })());
});
