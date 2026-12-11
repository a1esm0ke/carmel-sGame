// Il poster di tutte le creature di Nido: node design/poster.mjs → design/creature-poster.html
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../app/js/sim.js';
import { petMarkup } from '../app/js/art.js';
import { TIERS, norm } from '../app/js/rarity.js';

const OUT = fileURLToPath(new URL('./creature-poster.html', import.meta.url));
// Le animazioni delle specie epiche e rarissime: le stesse di app/css/style.css (blocco "le specie più rare").
const TIER_CSS = (() => {
  const css = readFileSync(new URL('../app/css/style.css', import.meta.url), 'utf8');
  const i = css.indexOf('/* ---------- le specie più rare');
  return i < 0 ? '' : css.slice(i) + ' @media (prefers-reduced-motion: reduce) { .tier-aura, .tier-ember, .tier-rim, .tier-halo, .tier-orbit, .tier-glint, .tier-ground, .tier-sheen { animation: none; } }';
})();

const W = 1200, H = 1130;

// [specie, x, base (piedi), scala, espressione]
const ROWS = [
  // dietro, sulla collina lontana: i comuni
  [['briciola', 140, 432, 1.0, 'happy'], ['muschio', 365, 418, 1.0, 'neutral'], ['nuvola', 600, 410, 1.0, 'love'], ['tartufo', 835, 418, 1.0, 'neutral'], ['pigiamino', 1060, 432, 1.0, 'happy']],
  // poi: non comuni e rari
  [['brace', 90, 612, 1.1, 'neutral'], ['dino', 255, 600, 1.1, 'happy'], ['lupetto', 425, 594, 1.1, 'neutral'], ['bongo', 600, 590, 1.1, 'happy'], ['perla', 775, 594, 1.1, 'love'], ['lillo', 945, 600, 1.1, 'happy'], ['pinna', 1110, 612, 1.1, 'neutral']],
  // le epiche
  [['tic', 300, 812, 1.3, 'happy'], ['volt', 600, 818, 1.36, 'neutral'], ['zigzag', 900, 812, 1.3, 'love']],
  // davanti a tutti: le rarissime
  [['rocco', 430, 1022, 1.5, 'happy'], ['stellino', 770, 1022, 1.5, 'love']],
];

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// un po' di caso, ma sempre uguale
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const stars = Array.from({ length: 70 }, () => {
  const x = rnd() * W, y = rnd() * 260, r = rnd() * 1.6 + .5;
  return `<circle class="tw" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r.toFixed(1)}" fill="#fff" style="animation-delay:${(rnd() * 3).toFixed(1)}s"/>`;
}).join('');
const flowers = (y0, y1, n, cols) => Array.from({ length: n }, () => {
  const x = rnd() * W, y = y0 + rnd() * (y1 - y0), c = cols[Math.floor(rnd() * cols.length)], k = .7 + rnd() * .6;
  return `<g transform="translate(${x.toFixed(0)} ${y.toFixed(0)}) scale(${k.toFixed(2)})"><path d="M0 0 v10" stroke="#5f9e58" stroke-width="1.6"/>`
    + [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-4" rx="2.6" ry="4" fill="${c}" transform="rotate(${a})"/>`).join('')
    + `<circle r="2" fill="#fff3b0"/></g>`;
}).join('');
const fireflies = Array.from({ length: 22 }, () => {
  const x = rnd() * W, y = 300 + rnd() * 480;
  return `<circle class="tw" cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="2.2" fill="#fff6a8" opacity=".9" style="animation-delay:${(rnd() * 3).toFixed(1)}s"/>`;
}).join('');

function creature([id, x, base, k, expr]) {
  const sp = SPECIES[id], t = TIERS[norm(sp.rarity)];
  const pet = `<g transform="translate(${(x - 60 * k).toFixed(1)} ${(base - 110 * k).toFixed(1)}) scale(${k})">${petMarkup(id, expr)}</g>`;
  const extra = id === 'stellino' ? `<circle cx="${x}" cy="${base - 60 * k}" r="${80 * k}" fill="url(#halo)"/>` : id === 'volt' ? `<ellipse cx="${x}" cy="${base + 4}" rx="${70 * k}" ry="${10 * k}" fill="#3ff0ff" opacity=".18"/>` : '';
  const rar = t.label.toUpperCase() + (sp.secret ? ' · SEGRETO' : '');
  const w = Math.max(96, sp.label.length * 11 + 34, rar.length * 7.4 + 26);
  const label = `<g transform="translate(${x} ${base + 30})"><rect x="${-w / 2}" y="-19" width="${w}" height="40" rx="14" fill="#fff" opacity=".95" stroke="${t.color}" stroke-width="2"/>`
    + `<text y="0" text-anchor="middle" font-family="Fredoka, Nunito, system-ui, sans-serif" font-weight="600" font-size="16" fill="#2b1838">${esc(sp.label)}</text>`
    + `<text y="14" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="10" fill="${t.color}" letter-spacing=".6">${esc(rar)}</text></g>`;
  return extra + pet + label;
}

const svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tutte le creature di Nido">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d2466"/><stop offset=".45" stop-color="#7a4fa8"/><stop offset=".75" stop-color="#ff9fb8"/><stop offset="1" stop-color="#ffd6a8"/></linearGradient>
    <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9d98c"/><stop offset="1" stop-color="#8cc07a"/></linearGradient>
    <linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd67e"/><stop offset="1" stop-color="#6fae62"/></linearGradient>
    <linearGradient id="h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86c96e"/><stop offset="1" stop-color="#4f9450"/></linearGradient>
    <radialGradient id="moon"><stop offset="0" stop-color="#fffbe6"/><stop offset=".6" stop-color="#fff1b8"/><stop offset="1" stop-color="#fff1b8" stop-opacity="0"/></radialGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#ffe680" stop-opacity=".45"/><stop offset="1" stop-color="#8a90e8" stop-opacity="0"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".45" r=".75"><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0f2e" stop-opacity=".35"/></radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${stars}
  <circle cx="1030" cy="120" r="80" fill="url(#moon)"/><circle cx="1030" cy="120" r="42" fill="#fffbe6"/><circle cx="1016" cy="110" r="7" fill="#f3e6b8"/><circle cx="1044" cy="132" r="5" fill="#f3e6b8"/>
  <g fill="#fff" opacity=".55"><ellipse cx="200" cy="200" rx="90" ry="18"/><ellipse cx="250" cy="188" rx="50" ry="16"/><ellipse cx="760" cy="230" rx="110" ry="16"/><ellipse cx="820" cy="218" rx="54" ry="15"/></g>
  <text x="${W / 2}" y="92" text-anchor="middle" font-family="Fredoka, Nunito, system-ui, sans-serif" font-weight="700" font-size="54" fill="#fff" stroke="#2b1838" stroke-width="8" paint-order="stroke" letter-spacing="1">Le creature di Nido</text>
  <text x="${W / 2}" y="132" text-anchor="middle" font-family="Nunito, system-ui, sans-serif" font-weight="800" font-size="18" fill="#ffe9f2">17 specie da far nascere: più sono in basso, più sono rare</text>
  <path d="M0 420 C180 360 360 380 600 372 C840 364 1020 352 1200 400 V${H} H0Z" fill="url(#h1)"/>
  ${flowers(400, 470, 26, ['#ffd1e0', '#fff', '#ffe28a'])}
  ${ROWS[0].map(creature).join('')}
  <path d="M0 590 C220 540 420 560 640 556 C860 552 1020 540 1200 580 V${H} H0Z" fill="url(#h2)"/>
  ${flowers(580, 650, 30, ['#ff9fb8', '#c7b8ff', '#fff'])}
  ${ROWS[1].map(creature).join('')}
  <path d="M0 770 C200 730 420 748 600 744 C800 740 1000 728 1200 760 V${H} H0Z" fill="url(#h3)"/>
  ${flowers(770, 890, 34, ['#ff8fb0', '#ffd34d', '#c7b8ff', '#fff'])}
  ${ROWS[2].map(creature).join('')}
  <path d="M0 960 C220 920 420 940 600 934 C800 928 1000 918 1200 950 V${H} H0Z" fill="#3f8546"/>
  ${flowers(960, 1100, 30, ['#ffd34d', '#c7b8ff', '#8fe0ff', '#fff'])}
  ${ROWS[3].map(creature).join('')}
  ${fireflies}
  <rect width="${W}" height="${H}" fill="url(#vig)" pointer-events="none"/>
</svg>`;

const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Le creature di Nido</title>
<style>
  body { margin: 0; background: #1a0f2e; display: grid; place-items: center; min-height: 100vh; }
  svg { width: 100%; max-width: 1200px; height: auto; display: block; }
  .breathe { transform-box: fill-box; transform-origin: 50% 100%; animation: br 3.2s ease-in-out infinite; }
  @keyframes br { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.015, 1.035); } }
  .tw, .twinkle, .glow { animation: tw 2.4s ease-in-out infinite; }
  .twinkle { transform-box: fill-box; transform-origin: center; }
  @keyframes tw { 0%, 100% { opacity: .95; } 50% { opacity: .3; } }
  .wag { transform-box: fill-box; transform-origin: 0% 100%; animation: wag .5s ease-in-out infinite alternate; }
  @keyframes wag { from { transform: rotate(-12deg); } to { transform: rotate(12deg); } }
  .flame { transform-box: fill-box; transform-origin: 50% 100%; animation: fl .45s ease-in-out infinite alternate; }
  @keyframes fl { from { transform: scale(1, 1); } to { transform: scale(.93, 1.08); } }
  @media (prefers-reduced-motion: reduce) { .breathe, .tw, .twinkle, .glow, .wag, .flame { animation: none; } }
  ${TIER_CSS}
</style></head>
<body>${svg}</body></html>`;
writeFileSync(OUT, html);
console.log('scritto', OUT, Math.round(html.length / 1024) + ' KB');
