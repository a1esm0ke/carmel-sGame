// Server di Nido per il PC: serve l'app e tiene i nidi, per provarlo in casa sulla stessa Wi-Fi.
// Uso: node server/node.mjs   (porta 5173; NIDO_DEV=0 per togliere gli strumenti di prova)
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Room, handleRoom, makeCode, normCode, lightPatch, Coalescer, liveFor, patchMessage, saveDeadline, LIVE_MAX_MS, RECONNECT_MSG,
  validRid, GATE, gateDay, newBook, gateCheck, sha256hex, provaWanted, PROVA_NO,
} from './core.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = join(root, 'server', 'data');
const dataFile = join(dataDir, 'nests.json');
const port = Number(process.env.PORT) || 5173;
const host = process.env.NIDO_HOST || '0.0.0.0';
const DEV = process.env.NIDO_DEV !== '0';
// I file dell'app, come su Cloudflare (tools/stamp.mjs): la pagina, sw.js, il manifest e le cartelle css, js, icons.
const PUBLIC_FILES = ['index.html', 'sw.js', 'manifest.webmanifest'], PUBLIC_DIRS = ['css', 'js', 'icons'];
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.json': 'application/json',
};

// ---------- nidi in memoria, salvati su file ----------
const nests = new Map(); // code -> { room, clients: Set<{ pid, res }> }
if (existsSync(dataFile)) {
  for (const [code, data] of Object.entries(JSON.parse(readFileSync(dataFile, 'utf8')))) {
    data.dev = DEV || !!data.prova; // il nido di prova ha sempre gli strumenti di prova
    nests.set(code, { room: new Room(data).upgrade(), clients: new Set() }); // i nidi di prima: gli sblocchi (tappa 27)
  }
}
// Un file solo per tutti i nidi. Vince il salvataggio più vicino: una raffica di azioni non lo rimanda all'infinito.
// I salvataggi vanno in fila (mai due scritture insieme sullo stesso .tmp) e un errore non fa cadere il server.
let saveTimer = null, saveAt = null, saving = Promise.resolve();
function scheduleSave(delay = 800) {
  const at = saveDeadline(saveAt, Date.now(), delay);
  if (saveTimer && at === saveAt) return;
  clearTimeout(saveTimer);
  saveAt = at;
  saveTimer = setTimeout(() => {
    saveTimer = null; saveAt = null;
    saving = saving.then(writeAll).catch(e => console.error('salvataggio', e));
  }, Math.max(0, at - Date.now()));
}
async function writeAll() {
  const out = {};
  for (const [code, n] of nests) out[code] = n.room.data;
  await mkdir(dataDir, { recursive: true });
  await writeFile(dataFile + '.tmp', JSON.stringify(out));
  await rename(dataFile + '.tmp', dataFile);
}

// ---------- avvisi: il server ricontrolla il nido all'ora giusta e manda le notifiche ----------
async function runAlerts(n, extra = []) {
  clearTimeout(n.timer);
  try {
    if (await n.room.refreshWeather()) broadcast(n, { type: 'weather', at: n.room.now() });
    const { msgs, nextReal } = n.room.alerts(presenceOf(n));
    const all = [...extra, ...msgs];
    if (all.length) {
      const sent = await n.room.deliver(all);
      console.log(`[${n.room.data.code}] avvisi: ${all.map(m => m.tag).join(', ')} (${sent} notifiche consegnate)`);
      broadcast(n, { type: 'alerts', at: n.room.now() });
    }
    scheduleSave();
    // null: nido abbandonato (core.js, abandoned), nessuna sveglia finché qualcuno non lo riapre
    if (nextReal !== null) n.timer = setTimeout(() => runAlerts(n), Math.min(Math.max(nextReal - Date.now(), 60e3), 2 ** 31 - 1));
  } catch (e) {
    console.error('avvisi', e);
    scheduleSave();
    n.timer = setTimeout(() => runAlerts(n), 5 * 60e3);
  }
}

const presenceOf = (n) => [...new Set([...n.clients].map(c => c.pid))];
// Le dirette partono al massimo ogni 250 ms per nido: in una raffica si manda lo stato più recente con tutti gli eventi.
// sid: la diretta di chi ha fatto l'azione, che stato ed evento li ha già dalla risposta (liveFor in core.js).
function broadcast(n, event, sid = null) {
  if (!event) return;
  if (event.type !== 'presence') n.room.bump(); // una novità (rev): vedi "pulse"
  if (!n.live) {
    n.live = new Coalescer((events, items) => {
      const msgFor = liveFor(n.room.view(presenceOf(n)), items);
      for (const c of n.clients) { const m = msgFor(c.sid); if (m) c.res.write(m); }
    });
  }
  n.live.push(event, sid);
}
// Chi è rientrato da un altro telefono: quello vecchio riceve l'avviso e viene staccato.
function kick(n, pid) {
  for (const c of [...n.clients]) {
    if (c.pid !== pid) continue;
    c.res.end('data: {"kicked":true}\n\n');
    if (c.bye) c.bye(); // ferma anche il suo ping (un write dopo end farebbe un errore non gestito)
    else n.clients.delete(c);
  }
}

// ---------- http ----------
function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) break; }
  // solo un oggetto JSON: "null" o un elenco farebbero cadere la creazione del nido (body.tz) con un 500
  try { const v = raw ? JSON.parse(raw) : {}; return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch { return {}; }
}

// Il limite dei nidi nuovi al giorno (GATE in core.js), come su Cloudflare. Sul PC con gli strumenti di prova è largo:
// le prove creano tanti nidi.
const gate = { book: null, limits: DEV ? { perIp: 500, total: 5000 } : GATE };
async function gateOk(req) {
  const day = gateDay();
  if (!gate.book || gate.book.day !== day) gate.book = newBook(day);
  const who = (await sha256hex(`${gate.book.salt}:${req.socket.remoteAddress || '?'}`)).slice(0, 16);
  return gateCheck(gate.book, who, gate.limits);
}

async function api(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // api, nests, CODE, op
  const body = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams); // GET: es. archive?key=photos
  if (parts.length === 2 && req.method === 'POST') {
    const g = await gateOk(req);
    if (!g.ok) return send(res, 429, { error: g.error });
    const prova = await provaWanted(body);
    if (prova === false) return send(res, 403, { error: PROVA_NO });
    let code;
    do { code = makeCode(); } while (nests.has(code));
    const { room, creds } = await Room.create(code, body, DEV, prova === true);
    room.upgrade(); // un nido nuovo parte dalla base (tappa 27)
    nests.set(code, { room, clients: new Set() });
    scheduleSave();
    runAlerts(nests.get(code));
    return send(res, 200, { ...creds, ...room.view([]) });
  }
  const n = nests.get(normCode(parts[2]));
  if (!n) return send(res, 404, { error: 'Nessun nido con questo codice.' });
  const op = parts[3] || 'view';
  const auth = {
    pid: req.headers['x-nido-pid'] || url.searchParams.get('pid'),
    token: req.headers['x-nido-token'] || url.searchParams.get('token'),
  };

  // Il controllo leggero di un telefono con la diretta chiusa per riposo: chi c'è e se è cambiato qualcosa (vedi worker.js).
  if (op === 'pulse') {
    try { n.room.auth(auth.pid, auth.token); } catch (e) { return send(res, e.status || 403, { error: e.message }); }
    return send(res, 200, { presence: presenceOf(n), rev: n.room.rev });
  }

  if (op === 'events') {
    try { n.room.auth(auth.pid, auth.token); } catch (e) { return send(res, e.status || 403, { error: e.message }); }
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const sid = url.searchParams.get('sid');
    const client = { pid: auth.pid, res, since: Date.now(), sid: validRid(sid) ? sid : null };
    n.clients.add(client);
    let gone = false;
    const bye = () => {
      if (gone) return;
      gone = true;
      clearInterval(ping);
      n.clients.delete(client);
      n.room.seen(client.pid); // "visto fino a qui" (vedi Room.seen in core.js)
      broadcast(n, { type: 'presence', at: n.room.now() });
      scheduleSave();
    };
    // come su Cloudflare: dopo LIVE_MAX_MS la diretta si chiude e il telefono in uso la riapre
    const ping = setInterval(() => {
      if (Date.now() - client.since >= LIVE_MAX_MS) { res.end(RECONNECT_MSG); bye(); } else res.write(': ping\n\n');
    }, 20000);
    req.on('close', bye);
    client.bye = bye;
    const hello = n.room.visit(auth.pid);
    broadcast(n, hello || { type: 'presence', at: n.room.now() }); // chi arriva riceve subito lo stato
    if (presenceOf(n).length === 2) {
      const tog = n.room.together();
      if (tog) broadcast(n, tog);
    }
    scheduleSave();
    runAlerts(n);
    return;
  }

  let out;
  try {
    out = await handleRoom(n.room, op, auth, body, presenceOf(n));
  } catch (e) {
    scheduleSave(); // un errore a metà azione: quello che è già cambiato si salva comunque
    throw e;
  }
  if (out.save) scheduleSave();
  if (out.kick) kick(n, out.kick);
  // la diretta di chi ha agito (se è aperta): non le si rimanda quello che ha già nella risposta
  const sid = op === 'act' && validRid(body.sid) ? body.sid : null;
  const light = out.event && lightPatch(n.room, out.event);
  if (light) {
    n.room.bump();
    const msg = patchMessage(n.room, light, presenceOf(n), out.event);
    for (const c of n.clients) if (!sid || c.sid !== sid) c.res.write(msg);
    if (!out.save) scheduleSave(5000); // le raffiche (tug.pull, xylo.notes, gym.progress…) si salvano tra poco
  } else if (out.event) {
    broadcast(n, out.event, sid);
    if (presenceOf(n).length === 2) {
      const tog = n.room.together();
      if (tog) broadcast(n, tog);
    }
    scheduleSave(out.quiet ? 5000 : 800);
    if (!out.quiet || (out.event.result && out.event.result.justReady)) runAlerts(n, n.room.eventAlerts(out.event, presenceOf(n)));
  }
  // la risposta dopo la diretta, con il rev di adesso (vedi worker.js): chi ha agito non rifà il GET al primo "pulse"
  if (out.event && out.body && typeof out.body.rev === 'number') out.body.rev = n.room.rev;
  send(res, out.status, out.body);
}

async function files(req, res, url) {
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  // Si guarda il file vero, non l'indirizzo: su Windows "/Server/…" o "/server%5C…" (il disco non distingue le maiuscole
  // e "\" separa le cartelle) superavano l'elenco delle cartelle vietate, fino a server/data/nests.json con tutti i token.
  const rel = relative(root, file).split(sep);
  const pub = rel.length === 1 ? PUBLIC_FILES.includes(rel[0]) : PUBLIC_DIRS.includes(rel[0]);
  if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !pub) {
    res.writeHead(404).end();
    return;
  }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Non trovato');
  }
}

for (const n of nests.values()) runAlerts(n);

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/nests')) await api(req, res, url);
    else await files(req, res, url);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, { error: 'Errore del server.' });
  }
}).listen(port, host, () => {
  console.log(`Nido è su http://localhost:${port}${DEV ? ' (strumenti di prova attivi)' : ''}`);
  if (host === '0.0.0.0') for (const list of Object.values(networkInterfaces())) {
    for (const ni of list || []) if (ni.family === 'IPv4' && !ni.internal) console.log(`Dall'iPhone (stessa Wi-Fi): http://${ni.address}:${port}`);
  }
});
