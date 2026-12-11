// Server di Nido su Cloudflare: un Worker che smista le richieste
// e un Durable Object per ogni nido (uno stato, due giocatori, sempre in ordine).
// Usa lo stesso core.js del server per il PC.
import {
  Room, handleRoom, makeCode, normCode, lightPatch, Coalescer, liveFor, patchMessage, SAVE_DELAY, saveDeadline, alarmTime, alarmDue,
  LIVE_MAX_MS, RECONNECT_MSG, validRid, gateDay, newBook, gateCheck, sha256hex, provaWanted, PROVA_NO,
} from './core.js';

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});
const enc = new TextEncoder();

// Il corpo di una richiesta, al massimo MAX_BODY byte (le richieste vere pesano pochi kB): oltre ritorna null e si
// risponde 413. Prima req.json() leggeva tutto, anche prima del controllo del token: un JSON enorme faceva lavorare
// (o cadere, 128 MB) il Durable Object. Un corpo che non è un oggetto JSON vale {} (come node.mjs).
const MAX_BODY = 64 * 1024;
async function readBody(req) {
  if (!req.body) return {};
  if (+req.headers.get('content-length') > MAX_BODY) return null;
  const reader = req.body.getReader(), parts = [];
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.byteLength;
    if (n > MAX_BODY) { reader.cancel().catch(() => {}); return null; }
    parts.push(value);
  }
  const all = new Uint8Array(n);
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.byteLength; }
  try {
    const v = n ? JSON.parse(new TextDecoder().decode(all)) : {};
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
const tooBig = () => json(413, { error: 'Richiesta troppo grande.' });

export class NestDO {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.room = null;
    this.clients = new Set();
    this.ping = null;
    this.alertAt = null; // quando ricontrollare gli avvisi (ms veri)
    this.saveAt = null;  // salvataggio rimandato in programma (dopo le azioni "a raffica")
    ctx.blockConcurrencyWhile(async () => {
      const data = await ctx.storage.get('data');
      if (data) this.room = new Room(data).upgrade(); // i nidi di prima: gli sblocchi a livelli (tappa 27), alla prima lettura
      // La sveglia rimasta da prima: di solito è quella degli avvisi (al massimo suona un controllo in anticipo).
      const at = ctx.storage.getAlarm ? await ctx.storage.getAlarm() : null;
      if (Number.isFinite(at)) this.alertAt = at;
    });
  }

  dev() { return this.env.NIDO_DEV === '1'; }
  save() {
    this.saveAt = null; // quello che c'era da salvare parte adesso
    return this.ctx.storage.put('data', this.room.data);
  }
  // Una sola sveglia per avvisi e salvataggio rimandato: punta alla prima delle due.
  async arm() {
    const at = alarmTime(this.alertAt, this.saveAt);
    if (at !== null) await this.ctx.storage.setAlarm(at);
  }
  // Dopo un'azione leggera: si salva entro SAVE_DELAY ms. Nella raffica la sveglia si sposta una volta sola.
  async saveSoon() {
    const at = saveDeadline(this.saveAt, Date.now(), SAVE_DELAY);
    if (at === this.saveAt) return;
    this.saveAt = at;
    await this.arm();
  }
  presence() { return [...new Set([...this.clients].map(c => c.pid))]; }

  send(client, text) {
    client.writer.write(enc.encode(text)).catch(() => this.drop(client));
  }
  // Le dirette partono al massimo ogni 250 ms: in una raffica si manda lo stato più recente con tutti gli eventi.
  // sid: la diretta di chi ha fatto l'azione, che stato ed evento li ha già dalla risposta (liveFor in core.js).
  broadcast(event, sid = null) {
    if (!event) return;
    if (event.type !== 'presence' && this.room) this.room.bump(); // una novità (rev): vedi "pulse"
    if (!this.live) {
      this.live = new Coalescer((events, items) => {
        if (!this.room || !this.clients.size) return; // nessuna diretta aperta: niente messaggio da preparare
        const msgFor = liveFor(this.room.view(this.presence()), items);
        for (const c of this.clients) { const m = msgFor(c.sid); if (m) this.send(c, m); }
      });
    }
    this.live.push(event, sid);
  }
  // Chi è rientrato da un altro telefono: quello vecchio riceve l'avviso e viene staccato.
  kick(pid) {
    for (const c of [...this.clients]) if (c.pid === pid) this.drop(c, 'data: {"kicked":true}\n\n');
  }
  // bye: un ultimo messaggio prima di chiudere (RECONNECT_MSG). Se il telefono non legge più (sospeso), close() resterebbe
  // in attesa per sempre tenendo aperta la richiesta: dopo 5 secondi la diretta si taglia (abort).
  drop(client, bye = null) {
    if (!this.clients.delete(client)) return;
    const w = client.writer;
    if (bye) {
      const cut = setTimeout(() => w.abort().catch(() => {}), 5000);
      w.write(enc.encode(bye)).then(() => w.close()).catch(() => {}).finally(() => clearTimeout(cut));
    } else w.close().catch(() => {});
    // Senza telefoni collegati niente timer: un setInterval in programma tiene il Durable Object sveglio (e pagato).
    if (!this.clients.size) this.stopPing();
    if (!this.room) return;
    this.room.seen(client.pid); // "visto fino a qui" (vedi Room.seen), salvato subito: poi il nido può andare in letargo
    this.broadcast({ type: 'presence', at: this.room.now() });
    this.save().catch(e => console.error('salvataggio', e));
  }
  togetherCheck() {
    if (this.presence().length === 2) this.broadcast(this.room.together());
  }
  startPing() {
    if (this.ping) return;
    this.ping = setInterval(() => this.pingTick(), 20000);
    if (this.ping && this.ping.unref) this.ping.unref(); // solo in Node (test): non tiene vivo il processo
  }
  // Ogni 20 s: il ping (una scrittura fallita scopre chi se n'è andato) e la chiusura delle dirette più vecchie di LIVE_MAX_MS.
  pingTick(now = Date.now()) {
    if (!this.clients.size) { this.stopPing(); return; }
    for (const c of [...this.clients]) {
      if (now - c.since >= LIVE_MAX_MS) this.drop(c, RECONNECT_MSG);
      else this.send(c, ': ping\n\n');
    }
  }
  stopPing() {
    if (this.ping) clearInterval(this.ping);
    this.ping = null;
  }

  async fetch(req) {
    const url = new URL(req.url);
    const op = url.pathname.split('/').filter(Boolean)[0] || 'view';
    const body = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams); // GET: es. archive?key=photos
    if (!body) return tooBig();
    const origin = req.headers.get('x-nido-origin');

    if (op === 'create') {
      if (this.room) return json(409, { error: 'Codice già usato.' });
      const prova = await provaWanted(body);
      if (prova === false) return json(403, { error: PROVA_NO });
      const { room, creds } = await Room.create(url.searchParams.get('code'), body, this.dev(), prova === true);
      this.room = room.upgrade(); // un nido nuovo parte dalla base (tappa 27)
      if (origin && origin.startsWith('https://')) room.data.origin = origin;
      await this.save();
      await this.runAlerts();
      return json(200, { ...creds, ...room.view([]) });
    }
    if (!this.room) return json(404, { error: 'Nessun nido con questo codice.' });
    this.room.data.dev = this.dev() || !!this.room.data.prova; // il nido di prova ha sempre gli strumenti di prova
    if (origin && origin.startsWith('https://')) this.room.data.origin = origin;
    const auth = {
      pid: req.headers.get('x-nido-pid') || url.searchParams.get('pid'),
      token: req.headers.get('x-nido-token') || url.searchParams.get('token'),
    };

    // Il controllo leggero di un telefono con la diretta chiusa per riposo (js/app.js): chi c'è e se è cambiato qualcosa.
    // Niente stato, niente simulazione, niente salvataggio: il nido si sveglia solo un attimo.
    if (op === 'pulse') {
      try { this.room.auth(auth.pid, auth.token); } catch (e) { return json(e.status || 403, { error: e.message }); }
      return json(200, { presence: this.presence(), rev: this.room.rev });
    }

    if (op === 'events') {
      try { this.room.auth(auth.pid, auth.token); } catch (e) { return json(e.status || 403, { error: e.message }); }
      const { readable, writable } = new TransformStream();
      const sid = url.searchParams.get('sid');
      const client = { pid: auth.pid, writer: writable.getWriter(), since: Date.now(), sid: validRid(sid) ? sid : null };
      this.clients.add(client);
      if (req.signal) req.signal.addEventListener('abort', () => this.drop(client));
      this.broadcast(this.room.visit(auth.pid) || { type: 'presence', at: this.room.now() }); // chi arriva riceve subito lo stato
      this.togetherCheck();
      this.startPing();
      this.ctx.waitUntil(this.runAlerts());
      return new Response(readable, {
        headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' },
      });
    }

    let out;
    try {
      out = await handleRoom(this.room, op, auth, body, this.presence());
    } catch (e) {
      // Un errore a metà azione: quello che è già cambiato si salva comunque, e il telefono riceve un errore leggibile.
      console.error('azione', op, e);
      await this.saveSoon();
      return json(500, { error: 'Errore del server.' });
    }
    if (out.save) await this.save();
    if (out.kick) this.kick(out.kick);
    // la diretta di chi ha agito (se è aperta): non le si rimanda quello che ha già nella risposta
    const sid = op === 'act' && validRid(body.sid) ? body.sid : null;
    const light = out.event && lightPatch(this.room, out.event);
    if (light) {
      this.room.bump();
      const msg = patchMessage(this.room, light, this.presence(), out.event);
      for (const c of this.clients) if (!sid || c.sid !== sid) this.send(c, msg);
      if (!out.save) await this.saveSoon(); // le raffiche (tug.pull, xylo.notes, gym.progress…) si salvano tra poco
    } else if (out.event) {
      this.broadcast(out.event, sid);
      this.togetherCheck();
      const quiet = out.quiet && !(out.event.result && out.event.result.justReady);
      if (quiet) { if (!out.save) await this.saveSoon(); }
      else this.ctx.waitUntil(this.runAlerts(this.room.eventAlerts(out.event, this.presence())));
    }
    // il rev della risposta: quello DOPO la novità appena mandata alla diretta (handleRoom l'ha letto prima del bump). Senza,
    // chi ha agito, con la diretta chiusa per riposo, al primo "pulse" vedeva un rev nuovo (la sua azione) e rifaceva il GET.
    if (out.event && out.body && typeof out.body.rev === 'number') out.body.rev = this.room.rev;
    return json(out.status, out.body);
  }

  // Avvisi: controlla il nido, manda le notifiche, salva e punta la sveglia al prossimo controllo.
  async runAlerts(extra = []) {
    if (!this.room) return;
    // Come sul PC (node.mjs): se qualcosa va storto qui, si salva comunque e si riprova tra 5 minuti,
    // così la sveglia del nido non si spegne per sempre.
    let next = Date.now() + 5 * 60e3;
    try {
      if (await this.room.refreshWeather()) this.broadcast({ type: 'weather', at: this.room.now() });
      const { msgs, nextReal } = this.room.alerts(this.presence());
      next = nextReal;
      const all = [...extra, ...msgs];
      if (all.length) {
        // Ad Apple serve sapere chi manda le notifiche: l'indirizzo pubblico di Nido.
        await this.room.deliver(all, { subject: this.env.VAPID_SUBJECT || this.room.data.origin });
        this.broadcast({ type: 'alerts', at: this.room.now() });
      }
    } catch (e) {
      console.error('avvisi', e);
    }
    // null: nido abbandonato (core.js, abandoned), nessuna sveglia finché qualcuno non lo riapre
    this.alertAt = next === null ? null : Math.max(next, Date.now() + 60e3);
    await this.save();
    await this.arm(); // la prima tra gli avvisi e un salvataggio rimandato arrivato nel frattempo
  }

  // La sveglia: salvataggio rimandato, avvisi, o tutti e due. Poi si riarma per quello che manca.
  async alarm() {
    if (!this.room) return;
    const due = alarmDue(this.alertAt, this.saveAt, Date.now());
    if (due.alerts) return this.runAlerts(); // salva anche
    if (due.save) await this.save();
    await this.arm();
  }
}

// Il portinaio dei nidi nuovi: un solo oggetto ("gate") che tiene il conto del giorno (GATE, gateCheck in core.js).
// Si sveglia solo quando qualcuno crea un nido.
export class GateDO {
  constructor(ctx) { this.ctx = ctx; }
  async fetch(req) {
    const body = (await readBody(req)) || {};
    const day = gateDay();
    let book = await this.ctx.storage.get('book');
    if (!book || book.day !== day) book = newBook(day);
    const who = (await sha256hex(`${book.salt}:${String(body.ip || '?').slice(0, 64)}`)).slice(0, 16);
    const r = gateCheck(book, who);
    if (r.ok) await this.ctx.storage.put('book', book);
    return json(r.ok ? 200 : 429, r.ok ? { ok: true } : { error: r.error });
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/nests')) return env.ASSETS.fetch(req);

    const parts = url.pathname.split('/').filter(Boolean); // api, nests, CODE, op
    if (parts.length === 2) {
      if (req.method !== 'POST') return json(405, { error: 'Metodo non permesso.' });
      const parsed = await readBody(req);
      if (!parsed) return tooBig();
      // il limite dei nidi nuovi al giorno; se il portinaio non risponde si lascia passare (meglio un nido in più che nessuno)
      if (env.GATE) {
        try {
          const g = await env.GATE.get(env.GATE.idFromName('gate')).fetch('https://gate/check', {
            method: 'POST', body: JSON.stringify({ ip: req.headers.get('CF-Connecting-IP') || '' }), headers: { 'Content-Type': 'application/json' },
          });
          if (g.status === 429) return json(429, await g.json().catch(() => ({ error: 'Troppi nidi nuovi oggi: riprova domani.' })));
        } catch (e) { console.error('portinaio', e); }
      }
      const body = JSON.stringify(parsed);
      for (let i = 0; i < 5; i++) {
        const code = makeCode();
        const stub = env.NEST.get(env.NEST.idFromName(code));
        const r = await stub.fetch(`https://nest/create?code=${code}`, {
          method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Nido-Origin': url.origin },
        });
        if (r.status !== 409) return r;
      }
      return json(500, { error: 'Non sono riuscito a creare il nido, riprova.' });
    }

    const code = normCode(parts[2]);
    if (code.length !== 6) return json(404, { error: 'Nessun nido con questo codice.' });
    // "create" lo chiama solo questo Worker, qui sopra e dopo il portinaio: da fuori un nido nasce solo con POST /api/nests
    if (parts[3] === 'create') return json(404, { error: 'Non trovato.' });
    const stub = env.NEST.get(env.NEST.idFromName(code));
    const rest = '/' + (parts.slice(3).join('/') || 'view') + url.search;
    const fwd = new Request('https://nest' + rest, req);
    fwd.headers.set('X-Nido-Origin', url.origin);
    return stub.fetch(fwd);
  },
};
