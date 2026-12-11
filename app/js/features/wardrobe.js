// Modulo "wardrobe": vestiti e accessori. Regole pure, uguali sul server e sui telefoni.
// Stato in s.wardrobe (creato pigramente):
//   { owned: { id: { by, at, gift? } }, wearing: { testa, collo, viso }, manualAt, autoAt, auto }
// Un accessorio per tipo: comprato da uno dei due o regalato (e allora si ricorda chi l'ha regalato).
// Ogni tanto si cambia da sé: preferisce i regali di chi gli vuole più bene e si veste secondo il tempo.
import * as S from '../sim.js';
import * as R from '../rarity.js';

export const SLOTS = [
  { id: 'testa', label: 'Testa' },
  { id: 'collo', label: 'Collo' },
  { id: 'viso', label: 'Viso' },
];
const SLOT_IDS = SLOTS.map(x => x.id);

// season: si trova in negozio solo in quella stagione (o col tempo giusto). gift: solo da regalare.
// warm: tiene caldo. sun: per il sole. night: si porta anche mentre dorme.
export const ITEMS = {
  lana:      { slot: 'testa', name: 'Cappellino di lana', un: 'un cappellino di lana', il: 'il cappellino di lana', price: 20, warm: true },
  berretto:  { slot: 'testa', name: 'Berretto', un: 'un berretto', il: 'il berretto', price: 10 },
  fiori:     { slot: 'testa', name: 'Coroncina di fiori', un: 'una coroncina di fiori', il: 'la coroncina di fiori', price: 24 },
  paglia:    { slot: 'testa', name: 'Cappello di paglia', un: 'un cappello di paglia', il: 'il cappello di paglia', price: 26, season: 'summer', sun: true },
  fiocco:    { slot: 'testa', name: 'Fiocco', un: 'un fiocco', il: 'il fiocco', price: 6 },
  cuffie:    { slot: 'testa', name: 'Cuffie', un: 'delle cuffie', il: 'le cuffie', price: 36 },
  cuoco:     { slot: 'testa', name: 'Cappello da cuoco', un: 'un cappello da cuoco', il: 'il cappello da cuoco', price: 30 },
  corona:    { slot: 'testa', name: 'Corona di carta', un: 'una corona di carta', il: 'la corona di carta', price: 8 },
  natale:    { slot: 'testa', name: 'Cappello di Natale', un: 'un cappello di Natale', il: 'il cappello di Natale', price: 22, season: 'winter', warm: true },
  cilindro:  { slot: 'testa', name: 'Cilindro elegante', un: 'un cilindro elegante', il: 'il cilindro', price: 60, gift: true },

  sciarpa:   { slot: 'collo', name: 'Sciarpa a righe', un: 'una sciarpa a righe', il: 'la sciarpa', price: 24, season: 'winter', warm: true },
  bandana:   { slot: 'collo', name: 'Bandana', un: 'una bandana', il: 'la bandana', price: 9 },
  papillon:  { slot: 'collo', name: 'Papillon', un: 'un papillon', il: 'il papillon', price: 12 },
  conchiglie:{ slot: 'collo', name: 'Collana di conchiglie', un: 'una collana di conchiglie', il: 'la collana di conchiglie', price: 20, season: 'summer' },
  campanello:{ slot: 'collo', name: 'Campanellino', un: 'un campanellino', il: 'il campanellino', price: 8 },
  cuori:     { slot: 'collo', name: 'Sciarpa coi cuori', un: 'una sciarpa coi cuori', il: 'la sciarpa coi cuori', price: 50, gift: true, warm: true },

  sole:      { slot: 'viso', name: 'Occhiali da sole', un: 'degli occhiali da sole', il: 'gli occhiali da sole', price: 22, sun: true },
  tondi:     { slot: 'viso', name: 'Occhiali tondi', un: 'degli occhiali tondi', il: 'gli occhiali tondi', price: 12 },
  mascherina:{ slot: 'viso', name: 'Mascherina da notte', un: 'una mascherina da notte', il: 'la mascherina', price: 10, night: true },
  monocolo:  { slot: 'viso', name: 'Monocolo', un: 'un monocolo', il: 'il monocolo', price: 32 },
  cuore:     { slot: 'viso', name: 'Occhiali a cuore', un: 'degli occhiali a cuore', il: 'gli occhiali a cuore', price: 45, gift: true, sun: true },

  // ----- solo nella Vetrina Rarità del negozio (o, rarissimamente, trovati a passeggio) -----
  cerchietto:{ slot: 'testa', name: 'Cerchietto a cuori', un: 'un cerchietto a cuori', il: 'il cerchietto a cuori', price: 60, rarity: 'raro', vetrina: true, months: [2] },
  mago:      { slot: 'testa', name: 'Cappello da mago', un: 'un cappello da mago', il: 'il cappello da mago', price: 120, rarity: 'rarissimo', vetrina: true },
  stelle:    { slot: 'testa', name: 'Corona di stelle', un: 'una corona di stelle', il: 'la corona di stelle', price: 320, rarity: 'leggendario', vetrina: true },
  salvagente:{ slot: 'collo', name: 'Salvagente a paperella', un: 'un salvagente a paperella', il: 'il salvagente', price: 60, rarity: 'raro', vetrina: true, months: [7, 8], sun: true },
  lattea:    { slot: 'collo', name: 'Sciarpa della Via Lattea', un: 'la sciarpa della Via Lattea', il: 'la sciarpa della Via Lattea', price: 260, rarity: 'leggendario', vetrina: true, warm: true },
  stellati:  { slot: 'viso', name: 'Occhiali stellati', un: 'degli occhiali stellati', il: 'gli occhiali stellati', price: 130, rarity: 'rarissimo', vetrina: true },
};
export const rarityOf = (id) => (isItem(id) ? R.ofItem(ITEMS[id]) : R.COMMON);
export const inCatalog = (id) => isItem(id) && !ITEMS[id].vetrina;

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export const isItem = (id) => has(ITEMS, id);
const no = (say, anim = 'neutral') => S.res(false, say, anim);
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';
const petName = (s) => (s.pet && s.pet.name) || 'il cucciolo';

const EMPTY = Object.freeze({ owned: {}, wearing: { testa: null, collo: null, viso: null } });
// Per disegnare: l'armadio salvato o uno vuoto (senza toccare lo stato).
export function wardrobeOf(s) { return (s && s.wardrobe && s.wardrobe.owned && s.wardrobe.wearing) ? s.wardrobe : EMPTY; }
function ensure(s) {
  const w = s.wardrobe;
  if (!w || typeof w !== 'object' || !w.owned || typeof w.owned !== 'object' || !w.wearing || typeof w.wearing !== 'object') {
    s.wardrobe = { owned: {}, wearing: { testa: null, collo: null, viso: null }, manualAt: 0, autoAt: 0, auto: null };
  }
  for (const k of SLOT_IDS) if (!(k in s.wardrobe.wearing)) s.wardrobe.wearing[k] = null;
  return s.wardrobe;
}

// Stagione della coppia: inverno da novembre a febbraio, estate da giugno ad agosto.
export function seasonOf(s, t) {
  const m = +S.dateKey(t, s.tz).slice(5, 7);
  return m >= 11 || m <= 2 ? 'winter' : m >= 6 && m <= 8 ? 'summer' : m <= 5 ? 'spring' : 'autumn';
}
// In negozio adesso? Quelli di stagione arrivano anche se fuori fa freddo (o caldo) davvero.
export function inShop(s, t, id) {
  const d = ITEMS[id];
  if (!d.season) return true;
  if (seasonOf(s, t) === d.season) return true;
  const w = S.currentWeather(s, t);
  if (w && typeof w.temp === 'number') return d.season === 'winter' ? w.temp < 8 : w.temp >= 24;
  return false;
}
const SEASON_LABEL = { winter: 'Torna in inverno', summer: 'Torna d\'estate' };
export const seasonNote = (id) => SEASON_LABEL[ITEMS[id].season] || '';

// Come chiamarlo nel diario: "la sciarpa di Bea" se è un regalo.
export function itemPhrase(s, id) {
  const w = wardrobeOf(s), o = w.owned[id], d = ITEMS[id];
  return o && o.gift && S.whoName(s, o.by) ? `${d.il} di ${S.whoName(s, o.by)}` : d.il;
}

// opts (dal negozio o dalle passeggiate): { price, vetrina: true (ammessi gli oggetti della vetrina), how: 'walk' }
function obtain(s, t, a, by, gift, opts = {}) {
  const w = ensure(s);
  const id = a && a.id;
  if (!isItem(id)) return no('Nell\'armadio questo non c\'è.');
  const d = ITEMS[id];
  if (gift) { const e = S.petReady(s); if (e) return e; }
  if (w.owned[id]) return no(w.owned[id].gift ? `Ce l'ha già: gliel'ha regalato ${who(s, w.owned[id].by)}.` : 'Ce l\'ha già nell\'armadio.');
  if (d.vetrina && !opts.vetrina) return no('Questo si trova solo nella Vetrina Rarità del negozio.');
  if (d.gift && !gift) return no('Questo non si compra: si può solo regalare.');
  if (!inShop(s, t, id)) return no(`${d.name}: ${seasonNote(id).toLowerCase()}.`);
  const price = Number.isFinite(opts.price) ? Math.max(0, Math.round(opts.price)) : d.price;
  if (s.coins < price) return no(`Servono ${price} zampette: ne avete ${s.coins}.`);
  s.coins -= price;
  w.owned[id] = gift ? { by, at: t, gift: true } : opts.how === 'walk' ? { by, at: t, found: true } : { by, at: t };
  const name = petName(s);
  const rarity = R.ofItem(d);
  if (rarity === R.LEGENDARY) S.firstTime(s, `leggendario.${id}`, t, `Accessorio leggendario: ${d.name}`);
  if (!gift) {
    if (opts.how === 'walk') S.log(s, t, `${name} ha trovato a passeggio ${d.un} e l'ha messo nell'armadio!`, 'wardrobe', by);
    else S.log(s, t, `${who(s, by)} ha comprato ${d.un} per ${name}.`, 'wardrobe', by);
    S.firstTime(s, 'armadio', t, `Il primo accessorio nell'armadio: ${d.un}`);
    return S.res(true, '', 'happy', { id, slot: d.slot, rarity });
  }
  // un regalo: lo indossa subito e se ne ricorda
  const p = s.pet;
  w.wearing[d.slot] = id;
  w.manualAt = t;
  p.mood = S.clamp(p.mood + 10);
  S.care(s, t, by, 4);
  S.log(s, t, `${who(s, by)} ha regalato a ${name} ${d.un}.`, 'wardrobe', by);
  S.firstTime(s, 'regalo_armadio', t, `Il primo regalo per ${name}: ${d.un}, da ${who(s, by)}`);
  return S.res(true, p.asleep ? 'Zzz… un regalo? Lo indosso anche nel sonno.' : 'Un regalo per me?! Lo metto subito!', p.asleep ? 'sleep' : 'love', { id, slot: d.slot, gift: true });
}

// Per il negozio (Vetrina Rarità, prezzo della vetrina) e per i ritrovamenti a passeggio (prezzo 0).
export function grant(s, t, id, by, opts = {}) {
  return obtain(s, t, { id }, by, !!opts.gift, { vetrina: true, price: opts.price, how: opts.how });
}

function wear(s, t, a, by) {
  const e = S.petReady(s);
  if (e) return e;
  const w = ensure(s);
  const slot = a && a.slot;
  if (!SLOT_IDS.includes(slot)) return no('Dove lo metto?');
  const id = a.id === undefined ? null : a.id;
  const name = petName(s);
  if (id === null) {
    const cur = w.wearing[slot];
    if (!cur) return S.res(true, '', 'neutral', { slot, id: null });
    w.wearing[slot] = null;
    w.manualAt = t;
    S.log(s, t, `${who(s, by)} ha tolto a ${name} ${ITEMS[cur].il}.`, 'wardrobe', by);
    return S.res(true, '', 'neutral', { slot, id: null, was: cur });
  }
  if (!isItem(id)) return no('Questo accessorio non esiste.');
  if (ITEMS[id].slot !== slot) return no('Non va lì!', 'yuck');
  if (!w.owned[id]) return no('Prima bisogna comprarlo.');
  if (w.wearing[slot] === id) return S.res(true, '', 'neutral', { slot, id });
  w.wearing[slot] = id;
  w.manualAt = t;
  S.log(s, t, `${who(s, by)} ha messo a ${name} ${itemPhrase(s, id)}.`, 'wardrobe', by);
  S.firstTime(s, 'vestito', t, `Il primo accessorio indossato: ${ITEMS[id].il}`);
  const gift = w.owned[id].gift;
  return S.res(true, gift && w.owned[id].by !== by ? 'Il regalo di ' + who(s, w.owned[id].by) + '! Il mio preferito.' : '', gift ? 'love' : 'happy', { slot, id });
}

// ---------- si veste da sé ----------
// Quanto gli piace un accessorio: i regali molto di più, e più è forte il legame con chi l'ha regalato.
export function fondness(s, id) {
  const o = wardrobeOf(s).owned[id];
  if (!o) return 0;
  if (!o.gift) return 1;
  const bond = (s.pet && s.pet.bond && s.pet.bond[o.by]) || 0;
  return 2 + bond / 20;
}
function pick(s, ids) {
  if (!ids.length) return null;
  const total = ids.reduce((n, id) => n + fondness(s, id), 0);
  let r = S.rnd(s) * total;
  for (const id of ids) { if ((r -= fondness(s, id)) < 0) return id; }
  return ids[ids.length - 1];
}
const AUTO_GAP = 5 * S.HOUR, MANUAL_GAP = 3 * S.HOUR;

// Decide (una volta all'ora, da sveglio) se cambiarsi. Ritorna la scelta fatta o null.
export function autoChange(s, t) {
  const p = s.pet, w = s.wardrobe;
  if (!p || p.asleep || p.away || !w || !w.owned) return null;
  const owned = Object.keys(w.owned).filter(isItem);
  if (!owned.length) return null;
  if (t - (w.autoAt || 0) < AUTO_GAP || t - (w.manualAt || 0) < MANUAL_GAP) return null;
  const wx = S.currentWeather(s, t);
  const temp = wx && typeof wx.temp === 'number' ? wx.temp : null;
  const hr = S.hourOf(t, s.tz);
  const sunny = !!wx && wx.kind === 'clear' && hr >= 9 && hr < 18.5 && temp !== null && temp >= 20;
  const cold = temp !== null && temp < 8;
  const hot = temp !== null && temp >= 18;
  const gloomy = hr >= 19 || (wx && ['rain', 'storm', 'snow', 'fog'].includes(wx.kind));
  const cur = w.wearing;
  let choice = null;
  const r = S.rnd(s);
  const free = (slot, f) => owned.filter(id => ITEMS[id].slot === slot && id !== cur[slot] && (!f || f(ITEMS[id])));
  if (cold && !(cur.collo && ITEMS[cur.collo].warm) && free('collo', d => d.warm).length && r < 0.6) {
    choice = { slot: 'collo', id: pick(s, free('collo', d => d.warm)) };
  } else if (cold && !cur.testa && free('testa', d => d.warm).length && r < 0.5) {
    choice = { slot: 'testa', id: pick(s, free('testa', d => d.warm)) };
  } else if (hot && cur.collo && ITEMS[cur.collo].warm && r < 0.6) {
    choice = { slot: 'collo', id: null, why: 'fa troppo caldo' };
  } else if (sunny && !(cur.viso && ITEMS[cur.viso].sun) && free('viso', d => d.sun).length && r < 0.5) {
    choice = { slot: 'viso', id: pick(s, free('viso', d => d.sun)) };
  } else if (gloomy && cur.viso && ITEMS[cur.viso].sun && r < 0.6) {
    choice = { slot: 'viso', id: null, why: 'il sole non c\'è più' };
  } else if (r < 0.1) {
    // un capriccio: qualcosa di diverso, adatto al tempo
    const ok = (d) => !(hot && d.warm) && !(d.sun && d.slot === 'viso' && !sunny) && !d.night;
    const cands = SLOT_IDS.flatMap(slot => free(slot, ok));
    const id = pick(s, cands);
    if (id) choice = { slot: ITEMS[id].slot, id };
  }
  if (!choice) return null;
  const name = petName(s);
  const was = cur[choice.slot];
  if (choice.id === null) {
    cur[choice.slot] = null;
    S.log(s, t, `${name} si è tolto ${ITEMS[was].il}: ${choice.why}.`, 'wardrobe');
  } else {
    cur[choice.slot] = choice.id;
    S.log(s, t, `${name} ha deciso di mettersi ${itemPhrase(s, choice.id)}.`, 'wardrobe');
    S.firstTime(s, 'vestito_da_solo', t, `${name} si è vestito da sé per la prima volta: ${ITEMS[choice.id].il}`);
  }
  w.autoAt = t;
  w.auto = { at: t, slot: choice.slot, id: choice.id, was: was || null };
  return w.auto;
}

function tick(s, t, h) {
  const w = s.wardrobe;
  if (!w || !w.owned) return;
  // una volta all'ora
  if (Math.floor(t / S.HOUR) === Math.floor((t - h * S.HOUR) / S.HOUR)) return;
  autoChange(s, t);
}

function notify(s, ev, others) {
  const r = ev.result || {};
  if (ev.type !== 'wardrobe.gift' || !r.ok || !isItem(r.id)) return [];
  const name = petName(s);
  return others.map(pid => ({ pid, title: `Un regalo per ${name}`, body: `${who(s, ev.by)} ha regalato a ${name} ${ITEMS[r.id].un}`, tag: 'wardrobe' }));
}

export default {
  id: 'wardrobe',
  actions: {
    // { id } compra un accessorio per l'armadio
    buy(s, t, a, by) { return obtain(s, t, a, by, false); },
    // { id } lo compra come regalo: si ricorda di chi è e lo indossa subito
    gift(s, t, a, by) { return obtain(s, t, a, by, true); },
    // { slot, id|null } glielo mette o glielo toglie
    wear,
  },
  quiet: [],
  tick,
  notify,
};
