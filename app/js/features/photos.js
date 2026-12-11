// Modulo "photos": le foto ricordo. Regole pure (server e telefoni).
// Nessuna immagine sul server: una foto è una piccola descrizione della scena in quel momento,
// che i telefoni ridisegnano identica quando serve (vedi js/ui/photos.js).
// Stato in s.photos (creato pigramente): { list: [foto], next }.
import * as S from '../sim.js';
import { ITEMS as HOME_ITEMS, WALLS, FLOORS, layoutOf, bedSpot } from './home.js';
import { visitorNow } from './rare.js';
import { photoBits as beautyBits } from './beauty.js';

export const MAX_PHOTOS = 60;
export const MAX_BYTES = 3000;
export const MAX_CAPTION = 60;
export const EXPRS = ['neutral', 'happy', 'love', 'sad', 'sulk', 'sick', 'tired', 'sleep', 'hungry', 'angry', 'yuck'];
const FLOOR = 470;

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;
const no = (say) => S.res(false, say, 'neutral');

// Didascalia pulita: testo semplice, una riga, al massimo 60 caratteri.
export function cleanCaption(v) {
  if (typeof v !== 'string') return '';
  const flat = Array.from(v, ch => { const c = ch.codePointAt(0); return c < 32 || c === 127 || c === 0x2028 || c === 0x2029 ? ' ' : ch; }).join('');
  return Array.from(flat.replace(/\s+/g, ' ').trim()).slice(0, MAX_CAPTION).join('').trim();
}

function ensure(s) {
  if (!s.photos || typeof s.photos !== 'object' || !Array.isArray(s.photos.list)) s.photos = { list: [], next: 1 };
  return s.photos;
}
export function photosOf(s) { return (s && s.photos && Array.isArray(s.photos.list)) ? s.photos.list : []; }
const find = (s, id) => {
  const n = Number.isInteger(+id) && +id > 0 ? +id : null;
  return n ? photosOf(s).find(p => p.id === n) || null : null;
};

// Quello che indossa (modulo "wardrobe", se c'è): copiato così com'è, ma solo se è piccolo e serializzabile.
function wearingOf(s) {
  const w = s.wardrobe && s.wardrobe.wearing;
  if (w === undefined || w === null) return null;
  try {
    const j = JSON.stringify(w);
    return j && j.length <= 600 ? JSON.parse(j) : null;
  } catch { return null; }
}

// La stanza in forma compatta: carta da parati, pavimento e [id, x, y] di ogni oggetto.
export function homeSnap(s) {
  const h = layoutOf(s);
  return {
    w: has(WALLS, h.wall) ? h.wall : 'rosa',
    f: has(FLOORS, h.floor) ? h.floor : 'legno',
    i: (h.items || []).filter(it => has(HOME_ITEMS, it.id)).slice(0, 30).map(it => [it.id, Math.round(it.x), Math.round(it.y)]),
  };
}
// E di nuovo nella forma che vuole il disegno della stanza.
export function homeOfSnap(h) {
  const items = (h && Array.isArray(h.i) ? h.i : []).filter(a => Array.isArray(a) && has(HOME_ITEMS, a[0]))
    .map((a, k) => ({ uid: k + 1, id: a[0], x: +a[1] || 0, y: +a[2] || 0 }));
  return { wall: h && has(WALLS, h.w) ? h.w : 'rosa', floor: h && has(FLOORS, h.f) ? h.f : 'legno', items, rev: 0 };
}

// La descrizione della foto, presa dallo stato. Dal telefono arrivano solo le cose che vede lui:
// l'espressione del momento e dove sta il cucciolo nella stanza.
export function snapshotOf(s, t, args = {}, by = null) {
  const p = s.pet, a = (args && typeof args === 'object') ? args : {};
  const snap = (a.snapshot && typeof a.snapshot === 'object') ? a.snapshot : a;
  const hr = S.hourOf(t, s.tz);
  const off = !!(p.lightsOff && !p.away);
  const w = S.currentWeather(s, t);
  const home = homeSnap(s);
  let expr = EXPRS.includes(snap.expr) ? snap.expr : (p.asleep ? 'sleep' : 'happy');
  if (p.asleep) expr = 'sleep';
  const x = num(snap.x), y = num(snap.y);
  const restY = p.asleep ? (p.sleptOnFloor ? FLOOR : bedSpot(layoutOf(s)).y) : FLOOR;
  const ph = {
    at: t, by: by || null, caption: cleanCaption(a.caption),
    species: p.species, name: String(p.name || '').slice(0, 40), expr,
    form: p.form || null, party: S.specialDay(s, t).length > 0,
    age: String(S.stageOf(s, t) || '').toLowerCase().slice(0, 12),
    glow: p.species === 'stellino' && (off || hr >= 20 || hr < 7),
    clean: Math.round(lim(num(p.clean) ?? 100, 0, 100) / 5) * 5,
    x: Math.round(lim(x ?? 195, 30, 360)),
    y: Math.round(p.asleep ? restY : lim(y ?? FLOOR, 400, FLOOR)),
    k: r1(lim(S.sizeOf(s, t) * 1.3, 0.5, 1.5) * 100) / 100,
    asleep: !!p.asleep, lightsOff: off,
    weather: w ? String(w.kind).slice(0, 12) : null,
    month: +S.dateKey(t, s.tz).slice(5, 7) - 1, hour: Math.round(hr * 10) / 10,
    home,
  };
  const wear = wearingOf(s);
  if (wear !== null) ph.wear = wear;
  // un ospite leggendario in casa: entra anche lui nella foto
  const vis = visitorNow(s, t);
  if (vis) ph.visitor = vis.kind;
  // trucco e sfilate (modulo "beauty"): il trucco del momento; con a.show, abito e trucco di quella sfilata, in passerella
  const bt = beautyBits(s, t, a.show);
  if (bt.look) ph.look = bt.look;
  if (bt.wear) ph.wear = bt.wear;
  if (bt.runway) ph.runway = 1;
  return ph;
}
export const jsonSize = (ph) => JSON.stringify(ph).length;

export default {
  id: 'photos',
  actions: {
    // { expr, x, y, caption } (o { snapshot: {expr, x, y}, caption }): salva una foto nell'album.
    take(s, t, a, by) {
      const bad = S.petReady(s);
      if (bad) return bad;
      const st = ensure(s);
      const list = st.list;
      if (list.length >= MAX_PHOTOS && list.every(p => p.pin)) return no('L\'album è pieno di preferite: togliete una stellina prima.');
      const ph = Object.assign({ id: st.next }, snapshotOf(s, t, a, by));
      if (jsonSize(ph) >= MAX_BYTES) { delete ph.look; }
      if (jsonSize(ph) >= MAX_BYTES) { delete ph.wear; }
      if (jsonSize(ph) >= MAX_BYTES) ph.home.i = ph.home.i.slice(0, 12);
      if (jsonSize(ph) >= MAX_BYTES) return no('Questa foto è troppo grande per l\'album.');
      st.next++;
      list.push(ph);
      // Se l'album è pieno, va via la foto più vecchia tra quelle senza stellina.
      while (list.length > MAX_PHOTOS) {
        const i = list.findIndex(p => !p.pin);
        if (i < 0) break;
        list.splice(i, 1);
      }
      const who = S.whoName(s, by) || 'Qualcuno';
      S.log(s, t, `${who} ha scattato una foto di ${s.pet.name}.`, 'photo', by);
      S.firstTime(s, 'foto', t, 'La prima foto insieme');
      return S.res(true, '', 'happy', { id: ph.id });
    },
    // { id, caption }
    caption(s, t, a) {
      const ph = find(s, a && a.id);
      if (!ph) return no('Questa foto non c\'è più.');
      ph.caption = cleanCaption(a.caption);
      return S.res(true, '', 'neutral', { id: ph.id, caption: ph.caption });
    },
    // { id }: le preferite non vanno mai via da sole. Senza "on" fa avanti e indietro.
    pin(s, t, a) {
      const ph = find(s, a && a.id);
      if (!ph) return no('Questa foto non c\'è più.');
      const on = typeof a.on === 'boolean' ? a.on : !ph.pin;
      if (on) ph.pin = true; else delete ph.pin;
      return S.res(true, '', 'neutral', { id: ph.id, pin: !!ph.pin });
    },
    // { id }
    remove(s, t, a, by) {
      const ph = find(s, a && a.id);
      if (!ph) return no('Questa foto non c\'è più.');
      if (ph.pin) return no('È tra le preferite: togliete prima la stellina.');
      s.photos.list = s.photos.list.filter(p => p !== ph);
      return S.res(true, '', 'neutral', { id: ph.id });
    },
  },
  quiet: [],
  tick: null,
  notify(s, ev, others) {
    if (ev.type !== 'photos.take' || !ev.result || !ev.result.ok) return [];
    const who = S.whoName(s, ev.by) || 'Qualcuno';
    const name = (s.pet && s.pet.name) || 'il cucciolo';
    return others.map(pid => ({ pid, title: 'Foto ricordo', body: `${who} ha scattato una foto di ${name}`, tag: 'photos' }));
  },
};
