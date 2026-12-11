// Modulo "home": arredare la stanza. Regole pure, uguali sul server e sui telefoni.
// Stato in s.home (creato pigramente): { wall, floor, walls, floors, owned, items: [{uid, id, x, y}], next, rev }.
// Coordinate della scena 390x560: pavimento da y=430, piedi del cucciolo a y=470.
import * as S from '../sim.js';
import * as R from '../rarity.js';

export const MAX_PLACED = 24;
export const WINDOW_AT = { x: 110, y: 150 };

export const CATS = [
  { id: 'cucce', label: 'Cucce' },
  { id: 'tappeti', label: 'Tappeti' },
  { id: 'lampade', label: 'Lampade' },
  { id: 'piante', label: 'Piante' },
  { id: 'quadri', label: 'Quadri' },
  { id: 'mensole', label: 'Mensole' },
  { id: 'sedute', label: 'Pouf e poltrone' },
  { id: 'tende', label: 'Tende' },
  { id: 'giochi', label: 'Giochi' },
  { id: 'varie', label: 'Varie' },
];

// zone: 'wall' (ancora al centro), 'floor' (ancora ai piedi), 'rug' (piatto, ancora al centro), 'window' (fisso alla finestra).
// box: ingombro rispetto all'ancora [x0, y0, x1, y1]. at: posto di partenza. group: al massimo uno nella stanza.
// sleep: dove dorme rispetto all'ancora. seat: dove si siede (preferiti). hide: [frase, dx, dy, priorità].
// nudge: il cucciolo ogni tanto lo sposta col muso.
export const ITEMS = {
  cuccia: { cat: 'cucce', zone: 'floor', name: 'Cuccia viola', un: 'una cuccia viola', il: 'la cuccia viola', nw: 'una cuccia nuova', price: 0, max: 1, box: [-58, -36, 58, 16], at: [320, 452], group: 'bed', sleep: [0, -8], hide: ['dietro la cuccia', -50, -8, 1] },
  nuvola: { cat: 'cucce', zone: 'floor', name: 'Letto nuvola', un: 'un letto nuvola', il: 'il letto nuvola', nw: 'un letto nuovo tutto morbido', price: 55, max: 1, box: [-60, -42, 60, 18], at: [320, 452], group: 'bed', sleep: [4, -12], hide: ['tra le nuvole del letto', -44, -18, 1] },
  cesta: { cat: 'cucce', zone: 'floor', name: 'Cesta di vimini', un: 'una cesta di vimini', il: 'la cesta di vimini', nw: 'una cuccia nuova di vimini', price: 36, max: 1, box: [-58, -30, 58, 15], at: [320, 452], group: 'bed', sleep: [0, -14], hide: ['sotto il cuscino della cesta', 30, -16, 1] },
  baldacchino: { cat: 'cucce', zone: 'floor', name: 'Lettino a baldacchino', un: 'un lettino a baldacchino', il: 'il lettino a baldacchino', nw: 'un lettino a baldacchino da principe', price: 90, max: 1, box: [-62, -128, 62, 15], at: [320, 452], group: 'bed', sleep: [0, -14], hide: ['dietro le tendine del letto', 52, -40, 1] },

  tappeto_rosa: { cat: 'tappeti', zone: 'rug', name: 'Tappeto rosa', un: 'un tappeto rosa', il: 'il tappeto rosa', nw: 'un tappeto nuovo', price: 0, max: 1, box: [-130, -26, 130, 26], at: [180, 478], seat: [0, -8], hide: ['sotto il tappeto', 96, 4, 2] },
  tappeto_arcobaleno: { cat: 'tappeti', zone: 'rug', name: 'Tappeto arcobaleno', un: 'un tappeto arcobaleno', il: 'il tappeto arcobaleno', nw: 'un tappeto arcobaleno', price: 28, max: 1, box: [-110, -24, 110, 24], at: [190, 500], seat: [0, -10], hide: ['sotto il tappeto arcobaleno', -80, 4, 2] },
  tappeto_stella: { cat: 'tappeti', zone: 'rug', name: 'Tappeto stella', un: 'un tappeto a stella', il: 'il tappeto a stella', nw: 'un tappeto a forma di stella', price: 15, max: 1, box: [-98, -36, 98, 30], at: [120, 500], seat: [0, -8], hide: ['sotto una punta della stella', 70, -6, 2] },

  lampada_stelo: { cat: 'lampade', zone: 'floor', name: 'Lampada a stelo', un: 'una lampada a stelo', il: 'la lampada a stelo', nw: 'una lampada nuova', price: 0, max: 1, box: [-25, -220, 25, 4], at: [321, 436], hide: ['dietro la lampada', 10, -40, 3] },
  lampada_fungo: { cat: 'lampade', zone: 'floor', name: 'Lampada fungo', un: 'una lampada fungo', il: 'la lampada fungo', nw: 'una lampada nuova', price: 24, max: 2, box: [-22, -50, 22, 6], at: [52, 462], nudge: true, hide: ['dietro il fungo luminoso', 14, -10, 2] },
  luna: { cat: 'lampade', zone: 'wall', name: 'Lampada luna', un: 'una lampada a luna', il: 'la lampada a luna', nw: 'una lampada nuova a forma di luna', price: 32, max: 1, box: [-24, -42, 10, 26], at: [366, 226], hide: ['dietro la luna', -6, 6, 3] },

  monstera: { cat: 'piante', zone: 'floor', name: 'Pianta grande', un: 'una pianta grande', il: 'la pianta grande', nw: 'una pianta nuova', price: 15, max: 2, box: [-40, -110, 40, 6], at: [44, 446], nudge: true, hide: ['tra le foglie della pianta', 0, -70, 2] },
  cactus: { cat: 'piante', zone: 'floor', name: 'Cactus fiorito', un: 'un cactus fiorito', il: 'il cactus', nw: 'un cactus nuovo', price: 8, max: 3, box: [-16, -50, 18, 4], at: [236, 446], nudge: true, hide: ['dietro il cactus', 6, -12, 3] },
  pianta_appesa: { cat: 'piante', zone: 'wall', name: 'Pianta appesa', un: 'una pianta appesa', il: 'la pianta appesa', nw: 'una pianta da appendere', price: 12, max: 2, box: [-24, -44, 24, 40], at: [210, 112], hide: ['nel vaso appeso', 0, -4, 3] },

  quadro_cuore: { cat: 'quadri', zone: 'wall', name: 'Quadro col cuore', un: 'un quadro col cuore', il: 'il quadro col cuore', nw: 'un quadro nuovo', price: 10, max: 2, box: [-22, -22, 22, 22], at: [214, 262], hide: ['dietro il quadro col cuore', 14, 14, 3] },
  poster: { cat: 'quadri', zone: 'wall', name: 'Poster arcobaleno', un: 'un poster arcobaleno', il: 'il poster', nw: 'un poster nuovo', price: 12, max: 2, box: [-34, -40, 34, 36], at: [272, 256], hide: ['dietro il poster', -20, 22, 3] },
  foto: { cat: 'quadri', zone: 'wall', name: 'Foto ricordo', un: 'una foto ricordo', il: 'la foto ricordo', nw: 'una foto di voi', price: 28, max: 2, box: [-26, -30, 26, 28], at: [360, 150], hide: ['dietro la foto ricordo', 12, 16, 3] },

  mensola: { cat: 'mensole', zone: 'wall', name: 'Mensola con piantina', un: 'una mensola con la piantina', il: 'la mensola', nw: 'una mensola nuova', price: 0, max: 1, box: [-55, -56, 55, 4], at: [291, 100], hide: ['dietro la piantina sulla mensola', -30, -12, 3] },
  mensola_libri: { cat: 'mensole', zone: 'wall', name: 'Mensola dei libri', un: 'una mensola di libri', il: 'la mensola dei libri', nw: 'una mensola piena di libri', price: 14, max: 2, box: [-50, -38, 50, 12], at: [110, 280], hide: ['tra i libri', -10, -14, 2] },

  pouf: { cat: 'sedute', zone: 'floor', name: 'Pouf rosa', un: 'un pouf rosa', il: 'il pouf', nw: 'un pouf nuovo', price: 22, max: 2, box: [-30, -37, 30, 7], at: [100, 468], seat: [0, -30], hide: ['dietro il pouf', 24, -14, 1] },
  poltrona: { cat: 'sedute', zone: 'floor', name: 'Poltroncina gialla', un: 'una poltroncina gialla', il: 'la poltroncina', nw: 'una poltroncina nuova', price: 60, max: 1, box: [-44, -62, 44, 4], at: [64, 460], seat: [0, -26], hide: ['sotto il cuscino della poltrona', 10, -26, 1] },
  cuscinone: { cat: 'sedute', zone: 'floor', name: 'Cuscinone', un: 'un cuscinone', il: 'il cuscinone', nw: 'un cuscinone morbidissimo', price: 10, max: 2, box: [-38, -28, 38, 6], at: [250, 486], seat: [0, -14], hide: ['sotto il cuscino', 0, -8, 1] },

  tende_rosa: { cat: 'tende', zone: 'window', name: 'Tende rosa', un: 'delle tende rosa', il: 'le tende rosa', nw: 'delle tende nuove', price: 26, max: 1, box: [-88, -82, 88, 68], at: [110, 150], group: 'curtain', hide: ['dietro la tenda', -66, 40, 2] },
  tende_pois: { cat: 'tende', zone: 'window', name: 'Tende a pois', un: 'delle tende a pois', il: 'le tende a pois', nw: 'delle tende nuove a pois', price: 30, max: 1, box: [-88, -82, 88, 68], at: [110, 150], group: 'curtain', hide: ['dietro la tenda', -66, 40, 2] },
  tende_stelle: { cat: 'tende', zone: 'window', name: 'Tende stellate', un: 'delle tende stellate', il: 'le tende stellate', nw: 'delle tende nuove con le stelle', price: 40, max: 1, box: [-88, -82, 88, 68], at: [110, 150], group: 'curtain', hide: ['dietro la tenda', 66, 40, 2] },

  cesta_giochi: { cat: 'giochi', zone: 'floor', name: 'Cesta dei giochi', un: 'una cesta dei giochi', il: 'la cesta dei giochi', nw: 'una cesta piena di giochi', price: 30, max: 1, box: [-32, -46, 32, 6], at: [240, 466], seat: [44, -2], nudge: true, hide: ['nella cesta dei giochi', 0, -30, 1] },
  orsetto: { cat: 'giochi', zone: 'floor', name: 'Orsetto', un: 'un orsetto', il: 'l\'orsetto', nw: 'un orsetto nuovo', price: 12, max: 2, box: [-16, -50, 16, 4], at: [140, 490], nudge: true, hide: ['dietro l\'orsetto', 10, -14, 2] },
  trenino: { cat: 'giochi', zone: 'floor', name: 'Trenino di legno', un: 'un trenino di legno', il: 'il trenino', nw: 'un trenino nuovo', price: 15, max: 1, box: [-28, -46, 26, 4], at: [200, 494], nudge: true, hide: ['nel vagone del trenino', -15, -16, 2] },

  bacheca: { cat: 'varie', zone: 'wall', name: 'Bacheca', un: 'una bacheca', il: 'la bacheca', nw: 'una bacheca', price: 0, max: 1, box: [-44, -33, 44, 33], at: [280, 155], fixed: true, hide: ['dietro un bigliettino in bacheca', 30, 20, 3] },
  lucine: { cat: 'varie', zone: 'wall', name: 'Filo di lucine', un: 'un filo di lucine', il: 'le lucine', nw: 'un filo di lucine', price: 38, max: 2, box: [-82, -10, 82, 20], at: [195, 46] },
  orologio: { cat: 'varie', zone: 'wall', name: 'Orologio', un: 'un orologio', il: 'l\'orologio', nw: 'un orologio nuovo', price: 15, max: 1, box: [-24, -28, 24, 24], at: [210, 182], hide: ['dietro l\'orologio', 14, 14, 3] },

  // ----- solo nella Vetrina Rarità del negozio (o, rarissimamente, trovati a passeggio) -----
  // vetrina: non si compra dal catalogo della casa. months: arriva in vetrina solo in quei mesi.
  zucca: { cat: 'lampade', zone: 'floor', name: 'Zucca lanterna', un: 'una zucca lanterna', il: 'la zucca lanterna', nw: 'una zucca che fa luce', price: 70, rarity: 'raro', vetrina: true, months: [10], max: 1, box: [-26, -42, 26, 4], at: [64, 464], nudge: true, hide: ['dietro la zucca', 16, -12, 2] },
  carillon: { cat: 'varie', zone: 'floor', name: 'Carillon con la ballerina', un: 'un carillon', il: 'il carillon', nw: 'un carillon che suona', price: 140, rarity: 'rarissimo', vetrina: true, max: 1, box: [-24, -52, 24, 4], at: [150, 468], hide: ['dietro il carillon', 14, -12, 2] },
  globo_neve: { cat: 'varie', zone: 'floor', name: 'Palla di neve', un: 'una palla di neve', il: 'la palla di neve', nw: 'una palla di neve con la casetta', price: 150, rarity: 'rarissimo', vetrina: true, months: [12], max: 1, box: [-24, -54, 24, 4], at: [262, 470], hide: ['dietro la palla di neve', 16, -14, 2] },
  lanterna_lucciole: { cat: 'lampade', zone: 'floor', name: 'Lanterna di lucciole', un: 'una lanterna di lucciole', il: 'la lanterna di lucciole', nw: 'una lanterna piena di lucciole', price: 300, rarity: 'leggendario', vetrina: true, max: 1, box: [-22, -70, 22, 4], at: [40, 462], hide: ['dietro la lanterna', 12, -16, 2] },
  quadro_aurora: { cat: 'quadri', zone: 'wall', name: 'Quadro dell\'aurora', un: 'il quadro dell\'aurora', il: 'il quadro dell\'aurora', nw: 'un quadro con l\'aurora che si muove', price: 280, rarity: 'leggendario', vetrina: true, max: 1, box: [-36, -28, 36, 28], at: [110, 300], hide: ['dietro il quadro dell\'aurora', 20, 18, 3] },

  // ----- il cortile (tappa 22): out = si mettono solo fuori, nella disposizione s.home.out -----
  // zone 'floor' = sul prato (come il pavimento), 'wall' = appeso alla staccionata. pool = sta nella piscinetta.
  // light: [dx, dy, r] la luce che fa di notte (si disegna sopra l'ombra della sera).
  // lock: { visitors: n } = si compra solo dopo aver conosciuto n animaletti diversi in cortile (la fontana leggendaria).
  panchina: { out: true, cat: 'giardino', zone: 'floor', name: 'Panchina di legno', un: 'una panchina', il: 'la panchina', nw: 'una panchina di legno', price: 30, max: 1, box: [-50, -48, 50, 4], at: [250, 448], seat: [0, -26] },
  aiuola: { out: true, cat: 'giardino', zone: 'floor', name: 'Aiuola fiorita', un: 'un\'aiuola fiorita', il: 'l\'aiuola', nw: 'un\'aiuola piena di fiori', price: 12, max: 3, box: [-34, -30, 34, 6], at: [330, 446], nudge: true },
  nano: { out: true, cat: 'giardino', zone: 'floor', name: 'Nano da giardino', un: 'un nano da giardino', il: 'il nano', nw: 'un nano da giardino col cappello rosso', price: 20, max: 2, box: [-16, -54, 16, 4], at: [70, 470], nudge: true },
  casetta_uccelli: { out: true, cat: 'giardino', zone: 'wall', name: 'Casetta degli uccellini', un: 'una casetta per gli uccellini', il: 'la casetta degli uccellini', nw: 'una casetta per gli uccellini (ora ne passano di più)', price: 26, max: 1, box: [-20, -30, 20, 24], at: [336, 384] },
  lanterne: { out: true, cat: 'luci', zone: 'wall', name: 'Lanterne di carta', un: 'delle lanterne di carta', il: 'le lanterne', nw: 'delle lanterne di carta colorate', price: 36, max: 2, box: [-72, -6, 72, 30], at: [236, 356], light: [0, 18, 80] },
  lampione: { out: true, cat: 'luci', zone: 'floor', name: 'Lampioncino', un: 'un lampioncino', il: 'il lampioncino', nw: 'un lampioncino da giardino', price: 24, max: 2, box: [-14, -98, 14, 4], at: [356, 440], light: [0, -84, 60] },
  cuccia_legno: { out: true, cat: 'riposo', zone: 'floor', name: 'Cuccia di legno', un: 'una cuccia di legno', il: 'la cuccia di legno', nw: 'una cuccia di legno: ora può dormire fuori', price: 45, max: 1, box: [-46, -72, 46, 8], at: [330, 452], group: 'bed', sleep: [0, -10] },
  amaca: { out: true, cat: 'riposo', zone: 'floor', name: 'Amaca', un: 'un\'amaca', il: 'l\'amaca', nw: 'un\'amaca tra due pali', price: 64, max: 1, box: [-62, -86, 62, 4], at: [240, 446], seat: [0, -34] },
  ciambella: { out: true, cat: 'piscina', zone: 'floor', pool: true, name: 'Ciambella a paperella', un: 'una ciambella a paperella', il: 'la ciambella', nw: 'una ciambella a paperella per la piscinetta', price: 18, max: 1, box: [-30, -22, 30, 10], at: [292, 488] },
  girandola: { out: true, cat: 'piscina', zone: 'floor', name: 'Girandola', un: 'una girandola', il: 'la girandola', nw: 'una girandola che gira col vento', price: 10, max: 3, box: [-14, -64, 14, 4], at: [196, 452], nudge: true },
  fontana: { out: true, cat: 'giardino', zone: 'floor', name: 'Fontana delle fate', un: 'la fontana delle fate', il: 'la fontana delle fate', nw: 'la fontana delle fate, con l\'acqua che brilla', price: 90, rarity: 'leggendario', lock: { visitors: 6 }, max: 1, box: [-44, -100, 44, 6], at: [210, 446], light: [0, -60, 70] },
};
// Le categorie del negozio del cortile.
export const OUT_CATS = [
  { id: 'giardino', label: 'Giardino' },
  { id: 'luci', label: 'Luci' },
  { id: 'riposo', label: 'Riposo' },
  { id: 'piscina', label: 'Piscina e vento' },
];
// Dove stanno le cose fisse del cortile (stesse coordinate della scena 390x560).
export const YARD = {
  fenceTop: 344,                          // la staccionata: le cose appese stanno tra qui e il prato
  pool: { x: 292, y: 488 },               // la piscinetta
  sand: { x: 128, y: 522 },               // la sabbiera
  swing: { x: 176, y: 232, seat: 434 },   // l'altalena: il ramo (perno) e il sedile
  bed: { x: 236, y: 470 },                // dove dorme se non c'è una cuccia (prima di rientrare)
};
// La rarità di ogni oggetto: scritta, oppure dal prezzo (vedi js/rarity.js).
export const rarityOf = (id) => (isItem(id) ? R.ofItem(ITEMS[id]) : has(WALLS, id) ? R.ofItem(WALLS[id]) : has(FLOORS, id) ? R.ofItem(FLOORS[id]) : R.COMMON);
// Nel catalogo normale della casa (il resto è solo in vetrina).
export const inCatalog = (id) => isItem(id) && !ITEMS[id].vetrina;
// Si mette in cortile (non nella stanza).
export const isOut = (id) => isItem(id) && !!ITEMS[id].out;

export const WALLS = {
  rosa: { name: 'Righe rosa', price: 0 },
  menta: { name: 'Pois menta', price: 15 },
  cielo: { name: 'Nuvolette', price: 28 },
  lilla: { name: 'Stelline lilla', price: 28 },
  limone: { name: 'Quadretti limone', price: 34 },
};
export const FLOORS = {
  legno: { name: 'Legno chiaro', price: 0 },
  scacchi: { name: 'Scacchi rosa', price: 30 },
  moquette: { name: 'Moquette azzurra', price: 15 },
  cotto: { name: 'Cotto toscano', price: 26 },
};

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
export const isItem = (id) => has(ITEMS, id);

// La stanza di sempre: cuccia viola a destra, tappeto rosa, lampada, mensola, bacheca.
const DEFAULT = Object.freeze({
  wall: 'rosa', floor: 'legno', walls: ['rosa'], floors: ['legno'],
  owned: { tappeto_rosa: 1, cuccia: 1, lampada_stelo: 1, mensola: 1, bacheca: 1 },
  items: [
    { uid: 1, id: 'tappeto_rosa', x: 180, y: 478 },
    { uid: 2, id: 'cuccia', x: 320, y: 452 },
    { uid: 3, id: 'lampada_stelo', x: 321, y: 436 },
    { uid: 4, id: 'mensola', x: 291, y: 100 },
    { uid: 5, id: 'bacheca', x: 280, y: 155 },
  ],
  next: 6, rev: 0,
});
export function defaultHome() { return JSON.parse(JSON.stringify(DEFAULT)); }
// Per disegnare: la stanza salvata, o quella di sempre (senza toccare lo stato).
export function layoutOf(s) { return (s && s.home && Array.isArray(s.home.items)) ? s.home : DEFAULT; }
function ensure(s) {
  if (!s.home || typeof s.home !== 'object' || !Array.isArray(s.home.items)) s.home = defaultHome();
  return s.home;
}
// Il cortile: una seconda disposizione dentro s.home (s.home.out), con le sue cose comprate (owned) e messe (items).
// All'inizio è vuoto: altalena, piscinetta e sabbiera ci sono già, sono parte del cortile.
const OUT_EMPTY = Object.freeze({ owned: Object.freeze({}), items: Object.freeze([]), next: 1, rev: 0 });
export function outOf(s) {
  const o = s && s.home && s.home.out;
  return o && typeof o === 'object' && Array.isArray(o.items) ? o : OUT_EMPTY;
}
export function ensureOut(s) {
  const h = ensure(s);
  if (!h.out || typeof h.out !== 'object' || !Array.isArray(h.out.items)) h.out = { owned: {}, items: [], next: 1, rev: 0 };
  h.out.owned = h.out.owned && typeof h.out.owned === 'object' ? h.out.owned : {};
  return h.out;
}
// La disposizione giusta: della stanza o del cortile.
export const layoutFor = (s, out) => (out ? outOf(s) : layoutOf(s));
const ensureFor = (s, out) => (out ? ensureOut(s) : ensure(s));
// Quanti ne avete (in stanza o in cortile, a seconda dell'oggetto).
export function ownedN(s, id) {
  if (!isItem(id)) return 0;
  const h = layoutFor(s, ITEMS[id].out);
  return (h.owned && h.owned[id]) || 0;
}
// Un oggetto ancora chiuso a chiave? Ritorna il perché (testo) o null. Per ora: la fontana, dopo n animaletti del cortile.
export const metVisitors = (s) => Object.values((s && s.yard && s.yard.met) || {}).filter(m => m && m.n > 0).length;
export function lockedWhy(s, id) {
  const L = isItem(id) && ITEMS[id].lock;
  if (!L || !L.visitors) return null;
  const n = metVisitors(s);
  return n >= L.visitors ? null : `Si sblocca quando avete conosciuto ${L.visitors} animaletti diversi in cortile: per ora ${n}.`;
}
// La cuccia del cortile, se c'è: lì dorme fuori. null = di notte rientra.
export function outBed(s) { return bedOf(outOf(s)); }

const placedCount = (h, id) => h.items.filter(i => i.id === id).length;
export const spare = (h, id) => Math.max(0, ((h.owned && h.owned[id]) || 0) - placedCount(h, id));

const lim = (v, a, b) => Math.round(Math.max(a, Math.min(b, v)));
// Tiene un oggetto nella sua zona: i quadri sul muro, i mobili sul pavimento, le tende alla finestra.
export function clampPos(id, x, y) {
  const d = ITEMS[id], b = d.box;
  if (!Number.isFinite(x)) x = d.at[0];
  if (!Number.isFinite(y)) y = d.at[1];
  if (d.zone === 'window') return { x: WINDOW_AT.x, y: WINDOW_AT.y };
  if (d.pool) return { x: YARD.pool.x, y: YARD.pool.y };
  const nx = lim(x, 2 - b[0], 388 - b[2]);
  // in cortile "il muro" è la staccionata
  if (d.zone === 'wall' && d.out) return { x: nx, y: lim(y, YARD.fenceTop + 4 - b[1], 426 - b[3]) };
  if (d.zone === 'wall') return { x: nx, y: lim(y, 32 - b[1], 424 - b[3]) };
  if (d.zone === 'rug') return { x: nx, y: lim(y, 452, 524) };
  return { x: nx, y: lim(y, 436, 496) };
}

export function absBox(it) {
  const b = ITEMS[it.id].box;
  return { x0: it.x + b[0], y0: it.y + b[1], x1: it.x + b[2], y1: it.y + b[3] };
}

// Ordine di disegno: tende, muro, tappeti, poi i mobili dal fondo verso chi guarda.
export function layers(items) {
  const L = { window: [], wall: [], rug: [], floor: [] };
  for (const it of items || []) { const d = ITEMS[it.id]; if (d) L[d.zone].push(it); }
  L.floor = L.floor.map((it, i) => [it, i]).sort((a, b) => a[0].y - b[0].y || a[1] - b[1]).map(a => a[0]);
  return L;
}

export function bedOf(h) { return h.items.find(i => ITEMS[i.id] && ITEMS[i.id].group === 'bed') || null; }
export function bedSpot(h) {
  const b = bedOf(h);
  if (!b) return { x: 320, y: 444 };
  const sl = ITEMS[b.id].sleep;
  return { x: b.x + sl[0], y: b.y + sl[1] };
}
export function corkBox(h) {
  const c = h.items.find(i => i.id === 'bacheca');
  return c ? absBox(c) : null;
}

// Nascondigli per il nascondino: 5-6 posti presi dai mobili della stanza.
export function hideSpots(h) {
  const out = [], seen = new Set();
  const cand = h.items.filter(i => ITEMS[i.id] && ITEMS[i.id].hide)
    .map(i => ({ i, d: ITEMS[i.id] })).sort((a, b) => a.d.hide[3] - b.d.hide[3] || a.i.uid - b.i.uid);
  for (const { i, d } of cand) {
    const [label, dx, dy] = d.hide;
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ x: Math.round(i.x + dx), y: Math.round(i.y + dy), label, uid: i.uid });
    if (out.length >= 6) break;
  }
  const extra = [
    { x: 110, y: 236, label: 'sotto il davanzale' },
    { x: 22, y: 474, label: 'nell\'angolo vicino al muro' },
    { x: 372, y: 440, label: 'dietro il battiscopa' },
    { x: 110, y: 120, label: 'sul vetro della finestra' },
  ];
  for (const e of extra) { if (out.length >= 5) break; if (!seen.has(e.label)) out.push(e); }
  return out;
}

// Il suo posto preferito, tra tappeti, pouf e cesta dei giochi (sempre lo stesso per lo stesso cucciolo).
export function favourite(h, name = '') {
  const c = h.items.filter(i => ITEMS[i.id] && ITEMS[i.id].seat);
  if (!c.length) return null;
  let k = 7;
  for (const ch of String(name)) k = (k * 31 + ch.charCodeAt(0)) % 9973;
  // pouf, poltrone e cesta prima dei tappeti: sono più divertenti
  const best = c.filter(i => ITEMS[i.id].zone !== 'rug');
  const list = best.length ? best : c;
  return list[k % list.length];
}

// ---------- azioni ----------
const who = (s, by) => S.whoName(s, by) || 'Qualcuno';
const numOr = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const uidOf = (v) => (Number.isInteger(+v) && +v > 0 ? +v : null);
const no = (say, anim = 'neutral') => S.res(false, say, anim);

function putNew(h, id, x, y) {
  const d = ITEMS[id];
  let swapped = null;
  if (d.group) {
    const old = h.items.find(i => ITEMS[i.id] && ITEMS[i.id].group === d.group);
    if (old) {
      h.items = h.items.filter(i => i !== old);
      swapped = old.id;
      if (x == null || y == null) { x = old.x; y = old.y; }
    }
  }
  const p = clampPos(id, x == null ? d.at[0] : x, y == null ? d.at[1] : y);
  const it = { uid: h.next++, id, x: p.x, y: p.y };
  h.items.push(it);
  return { it, swapped };
}

// Un oggetto in più per la casa. Usato dal catalogo (prezzo normale), dalla Vetrina Rarità del negozio
// (opts.price) e dalle passeggiate (opts.price = 0, opts.how = 'walk'). Lo mette subito nella stanza se c'è posto.
export function grant(s, t, id, by, opts = {}) {
  if (!isItem(id)) return no('Questo nel negozio non c\'è.');
  const d = ITEMS[id];
  const h = ensureFor(s, d.out); // le cose del cortile vanno nel cortile
  const price = Number.isFinite(opts.price) ? Math.max(0, Math.round(opts.price)) : d.price;
  const n = h.owned[id] || 0;
  if (n >= d.max) return no(d.max === 1 ? 'Ce l\'avete già.' : `Ne avete già ${d.max}: bastano così!`);
  if (s.coins < price) return no(`Servono ${price} zampette: ne avete ${s.coins}.`);
  s.coins -= price;
  h.owned[id] = n + 1;
  let uid = null, swapped = null;
  if (opts.place !== false && (h.items.length < MAX_PLACED || d.group)) {
    const r = putNew(h, id);
    uid = r.it.uid; swapped = r.swapped;
  }
  h.rev++;
  const rar = R.ofItem(d);
  if (opts.how === 'walk') S.log(s, t, `${(s.pet && s.pet.name) || 'Il cucciolo'} ha trovato a passeggio ${d.un} e l'ha portato a casa!`, 'home', by);
  else S.log(s, t, `${who(s, by)} ha comprato ${d.un} per ${d.out ? 'il cortile' : 'la casa'}.`, 'home', by);
  if (d.out) S.firstTime(s, 'arredo.cortile', t, `Il primo acquisto per il cortile: ${d.un}`);
  else S.firstTime(s, 'arredo', t, `Il primo acquisto per la casa: ${d.un}`);
  if (R.rank(rar) >= R.rank(R.LEGENDARY)) S.firstTime(s, `leggendario.${id}`, t, `Arredo leggendario: ${d.name}`);
  return S.res(true, '', 'happy', { kind: 'item', id, uid, swapped, rarity: rar, out: !!d.out });
}

function buyLook(s, t, h, by, kind, id) {
  const T = kind === 'wall' ? WALLS : FLOORS;
  const list = kind === 'wall' ? h.walls : h.floors;
  if (list.includes(id)) return no(kind === 'wall' ? 'Questa carta da parati ce l\'avete già.' : 'Questo pavimento ce l\'avete già.');
  const price = T[id].price;
  if (s.coins < price) return no(`Servono ${price} zampette: ne avete ${s.coins}.`);
  s.coins -= price;
  list.push(id);
  if (kind === 'wall') h.wall = id; else h.floor = id;
  h.rev++;
  const what = kind === 'wall' ? `la carta da parati ${T[id].name.toLowerCase()}` : `il pavimento ${T[id].name.toLowerCase()}`;
  S.log(s, t, `${who(s, by)} ha comprato ${what} per la casa.`, 'home', by);
  S.firstTime(s, 'arredo', t, `Il primo acquisto per la casa: ${what}`);
  return S.res(true, '', 'happy', { kind, id });
}

function setLook(s, t, a, by, kind) {
  const h = ensure(s);
  const T = kind === 'wall' ? WALLS : FLOORS;
  const id = a.id;
  if (!has(T, id)) return no(kind === 'wall' ? 'Carta da parati sconosciuta.' : 'Pavimento sconosciuto.');
  const list = kind === 'wall' ? h.walls : h.floors;
  if (!list.includes(id)) return no('Prima bisogna comprarlo.');
  const cur = kind === 'wall' ? h.wall : h.floor;
  if (cur === id) return S.res(true, '', 'neutral', { kind, id });
  if (kind === 'wall') h.wall = id; else h.floor = id;
  h.rev++;
  S.log(s, t, kind === 'wall'
    ? `${who(s, by)} ha cambiato la carta da parati: ${T[id].name.toLowerCase()}.`
    : `${who(s, by)} ha cambiato il pavimento: ${T[id].name.toLowerCase()}.`, 'home', by);
  return S.res(true, '', 'happy', { kind, id });
}

export default {
  id: 'home',
  actions: {
    // { id, place? } compra un oggetto (e lo mette subito nella stanza), una carta da parati o un pavimento.
    buy(s, t, a, by) {
      const h = ensure(s);
      const id = a.id;
      if (has(WALLS, id)) return buyLook(s, t, h, by, 'wall', id);
      if (has(FLOORS, id)) return buyLook(s, t, h, by, 'floor', id);
      if (!isItem(id)) return no('Questo nel negozio non c\'è.');
      if (ITEMS[id].vetrina) return no('Questo si trova solo nella Vetrina Rarità del negozio.');
      const why = lockedWhy(s, id);
      if (why) return no(why);
      return grant(s, t, id, by, { place: a.place });
    },
    // { uid, x, y } sposta un oggetto già nella stanza; { id, x?, y? } ne tira fuori uno dalla cantina.
    // out: true = nel cortile (i uid della stanza e del cortile sono separati; per { id } lo dice l'oggetto).
    place(s, t, a, by) {
      const byUid = a.uid !== undefined && a.uid !== null;
      const out = byUid ? !!a.out : isOut(a.id);
      const where = out ? 'nel cortile' : 'nella stanza';
      if (byUid) {
        const h = ensureFor(s, out);
        const uid = uidOf(a.uid);
        const it = uid && h.items.find(i => i.uid === uid);
        if (!it) return no(`Non lo trovo più ${where}.`);
        const x = numOr(a.x), y = numOr(a.y);
        if (x === null || y === null) return no('Dove lo metto?');
        const p = clampPos(it.id, x, y);
        if (p.x !== it.x || p.y !== it.y) { it.x = p.x; it.y = p.y; h.rev++; }
        return S.res(true, '', 'neutral', { kind: 'move', uid, id: it.id, x: p.x, y: p.y, out });
      }
      const id = a.id;
      if (!isItem(id)) return no('Questo oggetto non esiste.');
      const h = ensureFor(s, out);
      if (spare(h, id) <= 0) return no('In cantina non ce n\'è.');
      if (h.items.length >= MAX_PLACED && !ITEMS[id].group) return no(out ? 'Il cortile è pieno: mettete via qualcosa prima.' : 'La stanza è piena: mettete via qualcosa prima.');
      const r = putNew(h, id, numOr(a.x), numOr(a.y));
      h.rev++;
      S.log(s, t, `${who(s, by)} ha rimesso ${ITEMS[id].il} ${where}.`, 'home', by);
      return S.res(true, '', 'happy', { kind: 'new', uid: r.it.uid, id, swapped: r.swapped, out });
    },
    // { uid, out? } rimette un oggetto in cantina. La cuccia e la bacheca della stanza restano.
    store(s, t, a, by) {
      const out = !!a.out;
      const h = ensureFor(s, out);
      const uid = uidOf(a.uid);
      const it = uid && h.items.find(i => i.uid === uid);
      if (!it) return no(out ? 'Non lo trovo più nel cortile.' : 'Non lo trovo più nella stanza.');
      const d = ITEMS[it.id];
      if (d.fixed) return no('La bacheca resta: ci sono i vostri bigliettini.');
      // la cuccia del cortile si può mettere via: di notte dormirà in casa
      if (d.group === 'bed' && !out) return no('E io dove dormo? Prima mettete un\'altra cuccia.', 'sulk');
      h.items = h.items.filter(i => i !== it);
      h.rev++;
      S.log(s, t, `${who(s, by)} ha messo via ${d.il}.`, 'home', by);
      return S.res(true, '', 'neutral', { kind: 'store', uid, id: it.id, out });
    },
    setWall(s, t, a, by) { return setLook(s, t, a, by, 'wall'); },
    setFloor(s, t, a, by) { return setLook(s, t, a, by, 'floor'); },
  },
  quiet: [],
  tick: null,
  notify(s, ev, others) {
    if (ev.type !== 'home.buy' || !ev.result || !ev.result.ok) return [];
    const r = ev.result, name = S.whoName(s, ev.by) || 'Qualcuno';
    const what = r.kind === 'item' && ITEMS[r.id] ? ITEMS[r.id].un
      : r.kind === 'wall' ? 'una carta da parati nuova' : 'un pavimento nuovo';
    return others.map(pid => ({ pid, title: r.out ? 'Novità in cortile' : 'Novità in casa', body: `${name} ha comprato ${what}.`, tag: 'home' }));
  },
};
