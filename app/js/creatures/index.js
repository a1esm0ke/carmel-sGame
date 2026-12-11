// Il registro delle creature illustrate (tappa 17): un file per specie in js/creatures/<id>.js.
// Se una specie è qui, js/art.js (petMarkup) usa il suo disegno; altrimenti quello vecchio.
// Il contratto è in js/creatures/README.md. Le liste: classiche.js (le 6 di prima), nuove.js (le specie nuove).
import CLASSICHE from './classiche.js';
import NUOVE from './nuove.js';

export const CREATURES = {};
for (const m of [...CLASSICHE, ...NUOVE]) if (m && m.id) CREATURES[m.id] = m;
