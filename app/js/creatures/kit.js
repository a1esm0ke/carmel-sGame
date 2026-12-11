// Gli attrezzi comuni dello stile "illustrato" (tappa 17): contorno, sfumature, luci e ombre.
// Tutto in coordinate del cucciolo (0..120, piedi a y=110). Funzioni pure, niente DOM.
export const LINE = '#4a2f45';          // il colore del contorno (un prugna scuro, mai nero puro)
export const LW = 2.6;                  // spessore del contorno principale
export const LW2 = 1.8;                 // spessore dei contorni interni (dita, pieghe)
export const f = (n) => (+n).toFixed(1);

// Mescola due colori #rrggbb: k=0 → a, k=1 → b.
export function mix(a, b, k) {
  const p = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
export const light = (c, k = .35) => mix(c, '#ffffff', k);
export const dark = (c, k = .25) => mix(c, '#2b1838', k);

// Sfumatura radiale "morbida" (luce in alto a sinistra). Ritorna { def, url }.
// L'id deve essere unico per specie e parte: es. grad('beagle-body', ...). Copie identiche nello stesso documento vanno bene.
export function soft(id, base, o = {}) {
  const hi = o.hi || light(base, .4), lo = o.lo || dark(base, .18);
  const def = `<radialGradient id="cr-${id}" cx="${o.cx ?? .38}" cy="${o.cy ?? .3}" r="${o.r ?? .85}"><stop offset="0" stop-color="${hi}"/><stop offset=".55" stop-color="${base}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`;
  return { def, url: `url(#cr-${id})` };
}
// Sfumatura lineare dall'alto in basso.
export function vgrad(id, top, bottom) {
  return { def: `<linearGradient id="cr-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`, url: `url(#cr-${id})` };
}
// Un tratto pieno con contorno.
export const shape = (d, fill, o = {}) => `<path d="${d}" fill="${fill}" stroke="${o.stroke || LINE}" stroke-width="${o.w ?? LW}" stroke-linejoin="round" stroke-linecap="round"${o.extra ? ' ' + o.extra : ''}/>`;
// Il riflesso bianco lucido (una virgola di luce).
export const gloss = (d, op = .55) => `<path d="${d}" fill="#fff" opacity="${op}"/>`;
// Ombra morbida dentro una forma (per dare volume).
export const shade = (d, color = '#2b1838', op = .12) => `<path d="${d}" fill="${color}" opacity="${op}"/>`;
// Ingrandisce/rimpicciolisce un pezzo attorno a un punto (per l'età: g<1 nei piccoli).
export const grow = (x, y, g, inner) => g < 1 ? `<g transform="translate(${x} ${y}) scale(${g}) translate(${-x} ${-y})">${inner}</g>` : inner;
export const lerp = (a, b, k) => a + (b - a) * k;
