// Modulo "rare": interfaccia delle visite leggendarie (la Volpe argentata, la Cometina).
// Le disegna nella stanza (coordinate della scena 390x560, pavimento y=470), le annuncia una volta
// su ogni telefono e le ricorda nel Diario. Anche le foto le ritraggono (visitorMarkup, usato da js/ui/photos.js).
import * as V from '../features/rare.js';
import * as R from '../rarity.js';

const INK = '#2b1838';
const st = { seen: null, last: 0 };

const sparkles = (pts) => pts.map(([x, y, r, d]) => `<path d="M${x} ${y - r} Q${x + r * .2} ${y - r * .2} ${x + r} ${y} Q${x + r * .2} ${y + r * .2} ${x} ${y + r} Q${x - r * .2} ${y + r * .2} ${x - r} ${y} Q${x - r * .2} ${y - r * .2} ${x} ${y - r}Z" fill="#fff6a8" class="tw" style="animation-delay:${d}s"/>`).join('');

// La volpe accucciata sul pavimento, a sinistra; la cometa alla finestra.
export function visitorMarkup(kind, t = 0) {
  if (kind === 'volpe') {
    return `<g transform="translate(92 470)">
      <ellipse cx="0" cy="2" rx="34" ry="5" fill="#000" opacity=".14"/>
      <circle cx="0" cy="-26" r="44" fill="#dfe8ff" opacity=".22"/>
      <path d="M14 -6 Q44 -4 40 -30 Q36 -44 26 -40 Q34 -26 16 -18Z" fill="#c9d3e8" stroke="#a9b4cc" stroke-width="1.5"/>
      <path d="M36 -36 Q38 -42 30 -41" fill="#fff"/>
      <ellipse cx="2" cy="-14" rx="20" ry="15" fill="#dfe6f3"/>
      <ellipse cx="2" cy="-10" rx="11" ry="9" fill="#fff"/>
      <path d="M-22 -40 L-26 -60 L-12 -48Z M-2 -48 L2 -62 L8 -46Z" fill="#c9d3e8" stroke="#a9b4cc" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M-22 -48 L-23 -56 L-16 -49Z M0 -50 L2 -57 L5 -49Z" fill="#ffd0da"/>
      <path d="M-26 -38 Q-22 -54 -8 -52 Q6 -52 8 -38 Q6 -26 -6 -24 L-14 -20 Q-30 -26 -26 -38Z" fill="#e8eef9"/>
      <path d="M-30 -30 Q-22 -24 -14 -24 L-22 -20Z" fill="#fff"/>
      <circle cx="-33" cy="-29" r="2.6" fill="${INK}"/>
      <path d="M-18 -38 q3 -3 6 0 M-6 -38 q3 -3 6 0" stroke="${INK}" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <g fill="#ffb3c5" opacity=".7"><ellipse cx="-22" cy="-32" rx="3" ry="2"/><ellipse cx="4" cy="-32" rx="3" ry="2"/></g>
      <path d="M-10 -2 v-6 M-2 -2 v-6" stroke="#a9b4cc" stroke-width="2" stroke-linecap="round"/>
      ${sparkles([[-40, -62, 4, 0], [24, -60, 3, .7], [46, -20, 3.5, 1.3]])}</g>`;
  }
  if (kind === 'cometa') {
    const bob = Math.sin((t || 0) / 900) * 2;
    return `<g transform="translate(136 ${118 + bob})">
      <path d="M0 0 Q-40 26 -92 64 Q-36 18 0 0Z" fill="#ffd34d" opacity=".35"/>
      <path d="M0 0 Q-34 18 -76 40 Q-30 8 0 0Z" fill="#fff2a8" opacity=".55"/>
      <circle r="22" fill="#ffd34d" opacity=".25"/>
      <path d="M0 -13 Q3 -3 13 0 Q3 3 0 13 Q-3 3 -13 0 Q-3 -3 0 -13Z" fill="#ffe680" stroke="#ffc23d" stroke-width="1.5"/>
      <circle cx="-3" cy="-1" r="1.3" fill="${INK}"/><circle cx="3" cy="-1" r="1.3" fill="${INK}"/>
      <path d="M-2 3 q2 2 4 0" stroke="${INK}" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      ${sparkles([[-30, 26, 3, 0], [-56, 40, 2.5, .5], [-14, 30, 2, 1], [18, -16, 2.5, 1.4]])}</g>`;
  }
  return '';
}

function announce(ui, v) {
  const d = V.VISITORS[v.kind];
  ui.toast(`${R.badge(d.rarity)} ${ui.esc(d.name)} è venuta a trovarlo! Fategli una foto.`, '#ffc23d');
  ui.sfx.love && ui.sfx.love();
  if (v.kind === 'volpe') ui.sparkle(92, 430, '#dfe8ff'); else ui.sparkle(136, 118, '#ffd34d');
  ui.hearts(2);
  ui.say(v.kind === 'volpe' ? 'Una volpe d\'argento! Shh… non spaventatela.' : 'Una cometa! Esprimo un desiderio!', 3600);
}

export default {
  id: 'rare',
  games: [],
  drawItems(ui) {
    const s = ui.s;
    if (!s || s.phase !== 'pet') return '';
    const v = V.visitorNow(s, ui.now());
    return v ? visitorMarkup(v.kind, ui.now()) : '';
  },
  frame(ui) {
    const s = ui.s, r = performance.now();
    if (!s || r - st.last < 2000) return;
    st.last = r;
    const v = V.visitorNow(s, ui.now());
    const key = `nido.rare.seen.${ui.me ? ui.me.code : ''}`;
    if (st.seen === null) st.seen = ui.store.get(key) || 0;
    if (v && v.from !== st.seen && s.pet && !s.pet.away) {
      st.seen = v.from;
      ui.store.set(key, v.from);
      announce(ui, v);
    }
  },
  diary(ui) {
    const s = ui.s, seen = (s && s.rare && s.rare.seen) || {};
    const ids = Object.keys(V.VISITORS);
    const met = ids.filter(id => seen[id]);
    const esc = ui.esc;
    const rows = ids.map(id => {
      const d = V.VISITORS[id], x = seen[id];
      return x
        ? `<span>${R.badge(d.rarity)} ${esc(d.name)}${x.count > 1 ? ` ×${x.count}` : ''}, la prima volta il ${new Date(x.firstAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })}</span>`
        : `<span>${R.badge(d.rarity)} ???</span>`;
    }).join('');
    return `<h3>Visite leggendarie</h3><p class="muted">${met.length ? 'Qualcuno di speciale è passato di notte.' : 'Di notte, una volta ogni tanto, passa a trovarlo qualcuno di speciale. Più spesso se ci siete tutti e due.'}</p><div class="chips">${rows}</div>`;
  },
};
