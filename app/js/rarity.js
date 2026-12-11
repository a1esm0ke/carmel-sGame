// La scala di rarità di Nido, una sola per tutto il gioco: specie, tesori, amici, arredi, accessori,
// ricette, sogni, regali e la vetrina del negozio. Funzioni pure: vanno bene sul server e sui telefoni.
// Probabilità indicative (dettagli e tempi in BALANCE.md):
//   comune ~ più di 1 su 4 · non comune ~ 1 su 4 · raro ~ 1 su 8 · rarissimo ~ 1 su 25 · leggendario ~ 1 su 200 o meno.

export const COMMON = 'comune';
export const UNCOMMON = 'non comune';
export const RARE = 'raro';
export const EPIC = 'epico';       // tra raro e rarissimo (per ora solo le specie: Tic, Volt, Solid)
export const VERY_RARE = 'rarissimo';
export const LEGENDARY = 'leggendario';

export const ORDER = [COMMON, UNCOMMON, RARE, EPIC, VERY_RARE, LEGENDARY];

export const TIERS = {
  [COMMON]:    { id: COMMON,    rank: 0, label: 'Comune',      color: '#8c7a93', bg: '#f3ecf2', odds: 'più di 1 su 4' },
  [UNCOMMON]:  { id: UNCOMMON,  rank: 1, label: 'Non comune',  color: '#2f8a57', bg: '#e3f6ea', odds: 'circa 1 su 4' },
  [RARE]:      { id: RARE,      rank: 2, label: 'Raro',        color: '#1f6ea0', bg: '#dff2ff', odds: 'circa 1 su 8' },
  // Epico ha rango 2.5: i controlli "rarissimo o più" (rank >= 3) restano uguali.
  [EPIC]:      { id: EPIC,      rank: 2.5, label: 'Epico',     color: '#d9480f', bg: '#fff0e6', odds: 'circa 1 su 60' },
  [VERY_RARE]: { id: VERY_RARE, rank: 3, label: 'Rarissimo',   color: '#8a4fd6', bg: '#efe4ff', odds: 'circa 1 su 25' },
  [LEGENDARY]: { id: LEGENDARY, rank: 4, label: 'Leggendario', color: '#a86a00', bg: '#fff0c2', odds: '1 su 200 o meno' },
};

// I vecchi codici della passeggiata (c, u, r, v, l) e qualche sinonimo.
const ALIAS = { c: COMMON, u: UNCOMMON, r: RARE, v: VERY_RARE, l: LEGENDARY, common: COMMON, uncommon: UNCOMMON, rare: RARE, e: EPIC, epic: EPIC, epica: EPIC, veryRare: VERY_RARE, legendary: LEGENDARY };
export function norm(r) {
  if (typeof r !== 'string') return COMMON;
  if (Object.prototype.hasOwnProperty.call(TIERS, r)) return r;
  return ALIAS[r] || COMMON;
}
export const tier = (r) => TIERS[norm(r)];
export const rank = (r) => tier(r).rank;
export const label = (r) => tier(r).label;
export const color = (r) => tier(r).color;
export const atLeast = (r, min) => rank(r) >= rank(min);

// La rarità di un oggetto di catalogo: quella scritta, altrimenti dal prezzo.
export function ofPrice(price) {
  const p = +price || 0;
  return p <= 15 ? COMMON : p <= 40 ? UNCOMMON : p <= 90 ? RARE : p <= 200 ? VERY_RARE : LEGENDARY;
}
export function ofItem(d) {
  if (!d) return COMMON;
  return d.rarity ? norm(d.rarity) : ofPrice(d.price ?? d.cost);
}

// Una scelta pesata per rarità: weights = { comune: 60, raro: 10, ... }; r = numero tra 0 e 1.
export function roll(r, weights) {
  const entries = ORDER.filter(k => weights[k] > 0).map(k => [k, weights[k]]);
  const total = entries.reduce((a, [, w]) => a + w, 0);
  let x = r * total;
  for (const [k, w] of entries) { if ((x -= w) < 0) return k; }
  return entries.length ? entries[entries.length - 1][0] : COMMON;
}

// Il distintivo per le liste dell'interfaccia (stili in linea: funziona in ogni foglio).
const STAR = '<svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true" style="vertical-align:-1px;margin-right:3px"><path d="M5 0.6 L6.3 3.6 L9.5 3.9 L7.1 6 L7.8 9.2 L5 7.5 L2.2 9.2 L2.9 6 L0.5 3.9 L3.7 3.6Z" fill="currentColor"/></svg>';
export function badge(r, opts = {}) {
  const t = tier(r);
  if (opts.hideCommon && t.rank === 0) return '';
  const stars = t.rank >= 2 ? STAR.repeat(Math.floor(t.rank - 1)) : '';
  const glow = t.id === EPIC ? ';box-shadow:0 0 0 1.5px #ff922b inset,0 0 8px rgba(255,146,43,.5)' : t.rank === 4 ? ';box-shadow:0 0 0 1.5px #ffc23d inset,0 0 10px rgba(255,194,61,.55)' : '';
  return `<span class="rar rar-${String(t.rank).replace('.', '-')}" style="display:inline-flex;align-items:center;gap:0;white-space:nowrap;border-radius:99px;padding:1px 8px;font-weight:800;font-size:11.5px;line-height:1.5;letter-spacing:.01em;background:${t.bg};color:${t.color}${glow}">${stars}${t.label}</span>`;
}
