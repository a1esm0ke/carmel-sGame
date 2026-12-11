// Anteprima delle età (tappa 16): node design/eta.mjs → design/creature-eta.html
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../app/js/sim.js';
import { petMarkup } from '../app/js/art.js';
const OUT = fileURLToPath(new URL('./creature-eta.html', import.meta.url));
const ages = [['neonato', .62], ['cucciolo', .74], ['adolescente', .9], ['adulto', 1]];
const exprs = (process.argv[2] || 'neutral').split(',');
const rows = Object.values(SPECIES).map(sp => `<tr><th>${sp.label.slice(0,4)}</th>${ages.map(([a, k]) => `<td>${exprs.map(e => `<svg viewBox="-6 -4 132 124" width="${Math.round(88 * k)}" height="${Math.round(88 * k)}">${petMarkup(sp.id, e, { age: a, form: a === 'adulto' ? 'coccolone' : null })}</svg>`).join('')}</td>`).join('')}</tr>`).join('');
writeFileSync(OUT, `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>Le età</title><style>body{font-family:system-ui;background:#fff7fa}td{vertical-align:bottom;padding:2px 2px;border-left:1px solid #eee}th{text-align:left}svg{vertical-align:bottom}</style></head><body><table><tr><th></th>${ages.map(([a]) => `<th>${a}</th>`).join('')}</tr>${rows}</table></body></html>`);
console.log('ok');
