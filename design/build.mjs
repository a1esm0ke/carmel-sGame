// Costruisce design/creature-stili.html: una pagina unica (niente file esterni) per confrontare gli stili.
//   node design/build.mjs
import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SPECIES } from '../app/js/sim.js';
import { petMarkup } from '../app/js/art.js';
import { STYLES } from './creatures.mjs';

const OUT = fileURLToPath(new URL('./creature-stili.html', import.meta.url));
// Le animazioni delle specie epiche e rarissime: le stesse di app/css/style.css (blocco "le specie più rare").
const TIER_CSS = (() => {
  const css = readFileSync(new URL('../app/css/style.css', import.meta.url), 'utf8');
  const i = css.indexOf('/* ---------- le specie più rare');
  return i < 0 ? '' : css.slice(i) + ' @media (prefers-reduced-motion: reduce) { .tier-aura, .tier-ember, .tier-rim, .tier-halo, .tier-orbit, .tier-glint, .tier-ground, .tier-sheen { animation: none; } }';
})();

const species = Object.values(SPECIES);
const EXPRS = [['neutral', 'Tranquillo'], ['happy', 'Felice'], ['love', 'Innamorato'], ['sad', 'Triste'], ['sleep', 'Dorme'], ['angry', 'Arrabbiato'], ['eat', 'Mangia']];
const svg = (inner, size = 110) => `<svg viewBox="-6 -4 132 124" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');

const head = `<tr><th></th><th>★ Misto (nel gioco)</th>${STYLES.map(s => `<th>${s.id} · ${esc(s.name)}</th>`).join('')}</tr>`;
const rows = species.map(sp => `<tr><th>${esc(sp.label)}<small>${esc(sp.rarity)}</small></th>
  <td>${svg(petMarkup(sp.id, 'neutral'))}</td>${STYLES.map(s => `<td>${svg(s.draw(sp.id, 'neutral'))}</td>`).join('')}</tr>`).join('');

const moods = STYLES.map(s => `<section><h2>${s.id} · ${esc(s.name)}</h2><p>${esc(s.text)}</p>
  <div class="moods">${species.map(sp => `<div class="mrow"><b>${esc(sp.label)}</b>${EXPRS.map(([e, l]) => `<figure>${svg(s.draw(sp.id, e), 78)}<figcaption>${l}</figcaption></figure>`).join('')}</div>`).join('')}</div></section>`).join('');

const html = `<!DOCTYPE html>
<html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Nido — nuovi disegni delle creature</title>
<style>
  :root { --ink: #2b1838; --pink: #ff8fb0; --line: #f1e3f7; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Nunito", system-ui, sans-serif; color: var(--ink); background: #fff7fa; }
  main { max-width: 1060px; margin: 0 auto; padding: 24px 16px 60px; }
  h1 { font-family: "Fredoka", system-ui, sans-serif; font-size: 30px; margin: 0 0 6px; }
  h2 { font-family: "Fredoka", system-ui, sans-serif; font-size: 22px; margin: 34px 0 4px; }
  p { line-height: 1.45; margin: 4px 0 12px; max-width: 70ch; }
  .wrap { overflow-x: auto; background: #fff; border-radius: 22px; border: 2px solid var(--line); }
  table { border-collapse: collapse; width: 100%; min-width: 620px; }
  th, td { text-align: center; padding: 6px; }
  thead th { font-family: "Fredoka", system-ui, sans-serif; font-size: 16px; padding: 14px 6px 6px; position: sticky; top: 0; background: #fff; }
  tbody th { text-align: left; font-size: 15px; padding-left: 14px; white-space: nowrap; }
  tbody th small { display: block; color: #8a7896; font-weight: 700; font-size: 12px; }
  tbody tr + tr td, tbody tr + tr th { border-top: 1px solid var(--line); }
  td:nth-child(2) { background: #faf6fb; }
  .moods { display: grid; gap: 6px; }
  .mrow { display: flex; align-items: center; gap: 2px; overflow-x: auto; background: #fff; border-radius: 16px; border: 1px solid var(--line); padding: 4px 8px; }
  .mrow b { min-width: 76px; font-size: 14px; }
  figure { margin: 0; text-align: center; }
  figcaption { font-size: 11px; font-weight: 800; color: #8a7896; margin-top: -4px; }
  .breathe { transform-box: fill-box; transform-origin: 50% 100%; animation: br 3.2s ease-in-out infinite; }
  .float { animation: fl 3.4s ease-in-out infinite; }
  @keyframes br { 0%, 100% { transform: scale(1, 1); } 50% { transform: scale(1.02, .975); } }
  @keyframes fl { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
  .wag { transform-box: fill-box; transform-origin: 0% 100%; animation: wag .5s ease-in-out infinite alternate; }
  @keyframes wag { from { transform: rotate(-12deg); } to { transform: rotate(12deg); } }
  .flame { transform-box: fill-box; transform-origin: 50% 100%; animation: fla .6s ease-in-out infinite alternate; }
  @keyframes fla { from { transform: scale(1, .9); } to { transform: scale(.95, 1.08); } }
  .twinkle { transform-box: fill-box; transform-origin: center; animation: tw 1.8s ease-in-out infinite; }
  @keyframes tw { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: .6; transform: scale(.8); } }
  .note { background: #fff0c2; border-radius: 16px; padding: 12px 14px; font-weight: 700; }
  ${TIER_CSS}
</style></head>
<body><main>
  <h1>Nuovi disegni delle creature</h1>
  <p>Tre proposte per rendere le creature meno "frutta" e più creaturine. Gli occhi, le bocche e le espressioni restano quelli del gioco: cambia il corpo, con orecchie, code e segni diversi per ogni specie. I colori di ogni specie restano uguali.</p>
  <p class="note">Scegliete uno stile (A, B o C), oppure mescolate: per esempio "A per Briciola e Perla, C per Stellino". Si può anche chiedere di cambiare un dettaglio, come orecchie più lunghe o una coda diversa.</p>
  <div class="wrap"><table><thead>${head}</thead><tbody>${rows}</tbody></table></div>
  ${moods}
</main></body></html>`;
writeFileSync(OUT, html);
console.log('scritto', OUT, Math.round(html.length / 1024) + ' KB');
