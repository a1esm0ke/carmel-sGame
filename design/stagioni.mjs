// Le stagioni e il tempo (tappa 26): stanza e cortile per ogni stagione × tempo × ora, col vero js/art.js.
// node design/stagioni.mjs → design/stagioni.html (aprirlo nel browser; le animazioni sono quelle di app/css/style.css).
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as A from '../app/js/art.js';
import * as SE from '../app/js/features/seasons.js';
import { SPECIES } from '../app/js/sim.js';

const OUT = fileURLToPath(new URL('./stagioni.html', import.meta.url));
const css = readFileSync(new URL('../app/css/style.css', import.meta.url), 'utf8');
const ANIM = css.slice(css.indexOf('/* ---------- animazioni ---------- */'));
const TZ = 'Europe/Rome';
// ora di Roma (inverno UTC+1, estate UTC+2)
const at = (mo, d, h, m = 0) => Date.UTC(2026, mo, d, h - (mo >= 3 && mo <= 9 ? 2 : 1), m);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const HOME = { wall: 'rosa', floor: 'legno', items: [
  { uid: 1, id: 'tappeto_rosa', x: 180, y: 478 }, { uid: 2, id: 'cuccia', x: 320, y: 452 }, { uid: 3, id: 'lampada_stelo', x: 321, y: 436 },
  { uid: 4, id: 'mensola', x: 291, y: 100 }, { uid: 5, id: 'bacheca', x: 280, y: 155 }, { uid: 6, id: 'monstera', x: 214, y: 446 } ] };
const OUT_ITEMS = { items: [{ uid: 1, id: 'panchina', x: 250, y: 448 }, { uid: 2, id: 'aiuola', x: 330, y: 446 }, { uid: 3, id: 'lampione', x: 362, y: 440 },
  { uid: 4, id: 'casetta_uccelli', x: 336, y: 384 }, { uid: 5, id: 'girandola', x: 196, y: 452 }] };

// [didascalia, ora, tempo (env parziale), specie del cucciolo in cortile]
const base = { wk: null, code: null, temp: null, puddles: 0, ice: false, snow: 0, snowing: false, rainbow: 0, frost: 0, wind: 0.15 };
const SCENES = [
  ['Inverno, mattina di gelo', at(0, 15, 9), { wk: 'clear', code: 0, temp: -1, frost: 0.95 }, 'briciola'],
  ['Inverno, nevica', at(0, 15, 14), { wk: 'snow', code: 71, temp: -1, snow: 0.6, snowing: true, wind: 0.45, frost: 0.45 }, 'perla'],
  ['Il giorno dopo la neve', at(0, 16, 11), { wk: 'cloudy', code: 3, temp: 2, snow: 0.75, frost: 0.45 }, 'dino'],
  ['Inverno, sera (lampada calda)', at(0, 15, 17, 20), { wk: 'clear', code: 0, temp: 1, snow: 0.35, frost: 0.7 }, 'tic'],
  ['Inverno, notte di nebbia', at(0, 15, 22), { wk: 'fog', code: 45, temp: 0, frost: 0.7 }, 'nuvola'],
  ['Primavera, alba', at(3, 15, 6, 50), { wk: 'clear', code: 0, temp: 9 }, 'muschio'],
  ['Primavera, pioggia', at(3, 15, 11), { wk: 'rain', code: 61, temp: 12, puddles: 0.7, wind: 0.45 }, 'zigzag'],
  ['Dopo la pioggia: arcobaleno', at(3, 15, 15, 30), { wk: 'clear', code: 1, temp: 16, puddles: 0.8, rainbow: 1 }, 'rocco'],
  ['Primavera, sole (farfalle)', at(3, 16, 13), { wk: 'clear', code: 0, temp: 19 }, 'lillo'],
  ['Primavera, temporale', at(3, 16, 17), { wk: 'storm', code: 95, temp: 15, puddles: 0.9, wind: 1 }, 'volt'],
  ['Estate, mezzogiorno caldo', at(6, 15, 13), { wk: 'clear', code: 0, temp: 31 }, 'pinna'],
  ['Estate, tramonto', at(6, 15, 20, 40), { wk: 'clear', code: 1, temp: 27 }, 'bongo'],
  ['Estate, sera con le lucciole', at(6, 15, 22, 10), { wk: 'clear', code: 0, temp: 24 }, 'stellino'],
  ['Estate, temporale', at(6, 16, 16), { wk: 'storm', code: 95, temp: 24, puddles: 0.8, wind: 1 }, 'tartufo'],
  ['Autunno, vento e foglie', at(9, 20, 10), { wk: 'cloudy', code: 2, temp: 14, wind: 0.8 }, 'lupetto'],
  ['Autunno, nebbia al mattino', at(9, 20, 8, 15), { wk: 'fog', code: 45, temp: 9, frost: 0 }, 'pigiamino'],
  ['Autunno, pioggia', at(9, 21, 15), { wk: 'rain', code: 63, temp: 11, puddles: 0.75, wind: 0.8 }, 'brace'],
  ['Autunno, tramonto', at(9, 21, 18, 30), { wk: 'clear', code: 0, temp: 13, wind: 0.4 }, 'zigzag'],
];
const svgOf = (inner, w = 195) => `<svg viewBox="0 0 390 560" width="${w}" height="${w * 560 / 390}" preserveAspectRatio="xMidYMax slice">${inner}</svg>`;
function pet(sp, env, x, expr = 'happy', outside = true, age = 'adulto') {
  const k = 1.15, base = 470;
  const gear = SE.gearFor({ ...env, sun: true, season: env.season }, { outside, species: sp });
  return `<g transform="translate(${x - 60 * k} ${base - 110 * k}) scale(${k})">${A.petMarkup(sp, expr, { age })}${A.weatherWearMarkup(sp, expr, gear, { age })}</g>`;
}
let figs = '';
for (const [label, t, e, sp] of SCENES) {
  const env = { ...base, ...e, season: SE.seasonAt(t, TZ) };
  const indoor = SE.gearFor({ ...env, sun: true }, { outside: true, species: sp });
  const rack = indoor ? A.coatRackMarkup(indoor, 30, 318, { wet: env.wk === 'rain' || env.wk === 'storm' }) : '';
  const room = A.roomMarkup(t, { tz: TZ, env, home: HOME }) + rack + pet('briciola', env, 170, 'neutral', false);
  const yard = A.yardMarkup(t, { tz: TZ, env, out: OUT_ITEMS, pool: env.season === 'summer' ? 'open' : env.season === 'winter' ? 'frozen' : 'covered' })
    + pet(sp, env, 200) + A.yardFrontMarkup(env);
  figs += `<figure><div class="pair">${svgOf(room)}${svgOf(yard)}</div><figcaption>${esc(label)}<small>${esc(env.wk || 'sereno')} ${env.temp ?? ''}° · ${sp}</small></figcaption></figure>`;
}
// lo strato meteo su tutte le specie: pioggia, freddo, sole (paglia e occhiali), e tre età
const GEAR = [['Pioggia', { coat: true, boots: true, umbrella: true }], ['Freddo', { beanie: true, scarf: true, boots: true }], ['Sole', { straw: true }], ['Sole', { shades: true }]];
let sheet = '';
for (const sp of Object.keys(SPECIES)) {
  const cells = GEAR.map(([l, g]) => `<svg viewBox="-34 -40 188 166" width="120" height="106"><rect x="-34" y="-40" width="188" height="166" fill="#e9f5e2"/>${A.petMarkup(sp, 'happy')}${A.weatherWearMarkup(sp, 'happy', g)}</svg>`).join('');
  const ages = ['neonato', 'cucciolo', 'adolescente'].map(age => `<svg viewBox="-34 -40 188 166" width="120" height="106"><rect x="-34" y="-40" width="188" height="166" fill="#eef1fb"/>${A.petMarkup(sp, 'neutral', { age })}${A.weatherWearMarkup(sp, 'neutral', { coat: true, boots: true, umbrella: true, beanie: true, scarf: true }, { age })}</svg>`).join('');
  sheet += `<div class="row"><b>${esc(SPECIES[sp].label)}</b>${cells}${ages}</div>`;
}
const html = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nido: stagioni e tempo</title><style>
body { margin: 0; padding: 16px; background: #fbf4f6; font-family: Nunito, system-ui, sans-serif; color: #2b1838; }
h1, h2 { font-family: Fredoka, Nunito, sans-serif; } .grid { display: flex; flex-wrap: wrap; gap: 14px; }
figure { margin: 0; background: #fff; border-radius: 16px; padding: 8px; box-shadow: 0 2px 0 rgba(43,24,56,.08); }
.pair { display: flex; gap: 6px; } svg { display: block; border-radius: 10px; overflow: hidden; }
figcaption { font-weight: 800; font-size: 14px; margin-top: 6px; } figcaption small { display: block; font-weight: 600; color: #8a7a90; }
.row { display: flex; align-items: center; gap: 6px; margin: 6px 0; flex-wrap: wrap; } .row b { width: 110px; }
${ANIM}</style></head><body>
<h1>Le stagioni e il tempo</h1><p>Stanza e cortile disegnati da <code>app/js/art.js</code> (tappa 26). A sinistra la stanza, a destra il cortile.</p>
<div class="grid">${figs}</div>
<h2>Lo strato meteo su tutte le specie</h2><p>Pioggia, freddo, sole (paglia o occhiali); poi neonato, cucciolo e adolescente con tutto addosso.</p>${sheet}
</body></html>`;
writeFileSync(OUT, html);
console.log(`scritto ${OUT} (${Math.round(html.length / 1024)} KB)`);
