// L'archivio: le raccolte pesanti e lette di rado (foto, ricordi della domanda del giorno, regali scartati,
// diario vecchio) non viaggiano in ogni stato mandato ai telefoni. Al loro posto lo stato porta una parte
// piccola (quella che serve alla simulazione e all'interfaccia di tutti i giorni) e, in s.archived[chiave],
// un segnaposto { n, rev }: n = quanti elementi ha la raccolta intera, rev = la sua impronta.
// Il telefono chiede la raccolta intera quando serve (GET /api/nests/CODICE/archive?key=...) e la tiene
// da parte finché rev non cambia. Il server ha sempre lo stato intero.
//
// Regola d'oro: S.advance sul telefono non deve mai dipendere da un dato archiviato. Per questo:
// - del diario restano le ultime 100 righe, più tutto quello delle ultime 24 ore (i sogni leggono le ultime
//   18 ore) e tutto quello dopo l'ultimo trucco (beauty.tick cerca un bagno dopo il trucco);
// - i ricordi della domanda del giorno ricevono solo push (rollover): una parte vuota va bene;
// - dei regali restano tutti quelli ancora da scartare (le regole li cercano) e gli ultimi 8 scartati;
// - le foto non le legge nessuna regola del telefono.
// Sogni, cartoline, tesori della passeggiata, sfilate e "prime volte" restano nello stato: sono piccoli
// (tetti fissi) e alcuni li toccano i tick (sogni, tesori, prime volte).
export const LOG_INLINE = 100, GIFTS_INLINE = 8;
const DAY = 864e5;

export const ARCHIVES = {
  log: {
    get: (s) => (Array.isArray(s.log) ? s.log : null),
    set: (c, v) => { c.log = v; },
    keep(list, s, t) {
      const lookAt = s.beauty && s.beauty.look && s.beauty.look.at;
      const since = Math.min(t - DAY, Number.isFinite(lookAt) ? lookAt : Infinity);
      let cut = Math.max(0, list.length - LOG_INLINE);
      while (cut > 0 && list[cut - 1].at >= since) cut--;
      return list.slice(cut);
    },
  },
  photos: {
    get: (s) => (s.photos && Array.isArray(s.photos.list) ? s.photos.list : null),
    set: (c, v) => { c.photos = { ...c.photos, list: v }; },
    keep: () => [],
  },
  past: {
    get: (s) => (s.duo && Array.isArray(s.duo.past) ? s.duo.past : null),
    set: (c, v) => { c.duo = { ...c.duo, past: v }; },
    keep: () => [],
  },
  gifts: {
    get: (s) => (s.duo && Array.isArray(s.duo.gifts) ? s.duo.gifts : null),
    set: (c, v) => { c.duo = { ...c.duo, gifts: v }; },
    keep(list) {
      const opened = list.filter(g => g && g.opened).sort((a, b) => (a.openedAt || 0) - (b.openedAt || 0));
      const last = new Set(opened.slice(-GIFTS_INLINE));
      return list.filter(g => !(g && g.opened) || last.has(g));
    },
  },
};
export const ARCHIVE_KEYS = Object.keys(ARCHIVES);

// Impronta veloce e uguale ovunque (FNV-1a a 32 bit sul JSON), più la lunghezza.
export function revOf(list) {
  const j = JSON.stringify(list);
  let h = 0x811c9dc5;
  for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${list.length}.${(h >>> 0).toString(36)}`;
}

// La raccolta intera (sul server).
export function fullOf(s, key) {
  const a = ARCHIVES[key];
  return a ? a.get(s) || [] : null;
}

// Lo stato leggero da mandare ai telefoni: una copia superficiale, lo stato vero non si tocca.
export function slimState(s, t) {
  if (!s || typeof s !== 'object') return s;
  const c = { ...s };
  const archived = {};
  for (const [key, a] of Object.entries(ARCHIVES)) {
    const list = a.get(s);
    if (!list || !list.length) continue;
    const kept = a.keep(list, s, t);
    if (kept.length >= list.length) continue;
    a.set(c, kept);
    archived[key] = { n: list.length, rev: revOf(list) };
  }
  if (Object.keys(archived).length) c.archived = archived;
  else delete c.archived;
  return c;
}

// Le radici dello stato che contengono raccolte archiviate (le patch leggere di questi moduli non vanno bene).
export const ARCHIVE_ROOTS = new Set(['log', 'photos', 'duo']);
