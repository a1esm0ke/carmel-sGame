// Bongo, la scimmietta giocherellona: testa tonda con la grande maschera a cuore color pesca attorno a occhi e muso,
// orecchie tonde ai lati, un ciuffetto in cima, braccia lunghe con le manine in grembo (o una alzata a salutare,
// con la banana rubata, quando è felice) e una coda lunga che finisce a ricciolo e scodinzola.
import { LINE, LW, LW2, f, mix, light, dark, soft, shape, gloss, shade, grow, lerp } from './kit.js';
import { mx } from './classiche-corpo.js';

const HEAD = 'M60 37 C82 37 97 50 97 66.5 C97 83 82 92 60 92 C38 92 23 83 23 66.5 C23 50 38 37 60 37Z';
const HEAD_SHADE = 'M97 66.5 C97 83 82 92 60 92 C76 88.5 88 80 91.5 66 C93 58 92 52 89.5 47.5 C94.5 52.5 97 59 97 66.5Z';
const HEAD_GLOSS = 'M30.5 54 C33 46.5 39.5 41.5 47 40.3 C41.5 43.3 37 47.5 34.5 53.5 C33.5 56 30 56.5 30.5 54Z';
// La maschera a cuore: due lobi attorno agli occhi, la punta di pelo in mezzo, giù fino al mento.
const MASK = 'M60 58 C57.5 50 51 46.8 44.5 47.3 C35 48 29.3 55.5 29.3 64.5 C29.3 71.5 30.8 76.5 33.8 80.8'
  + ' C38 87.6 48 91.4 60 91.4 C72 91.4 82 87.6 86.2 80.8 C89.2 76.5 90.7 71.5 90.7 64.5 C90.7 55.5 85 48 75.5 47.3 C69 46.8 62.5 50 60 58Z';
const MUZZLE = 'M60 70.6 C69.5 70.6 74.8 75.5 74.8 81 C74.8 86.8 68.5 90 60 90 C51.5 90 45.2 86.8 45.2 81 C45.2 75.5 50.5 70.6 60 70.6Z';
const TUFT = 'M53.5 40 C51 33.5 53 28.5 58.5 26.6 C56.8 29.8 57.2 32.4 59.4 34.2 C59.8 29.6 63.4 26.2 68.6 26.8 C65.6 28.8 64.2 31.6 64.8 34.6 C66.4 33 69 32.6 71 33.6 C68.6 35.2 67.4 37.6 67.2 40.2Z';
// Il corpo seduto: busto a pera, ginocchia ai lati, piedoni color pesca davanti.
const TORSO = 'M41 83 C29 88.5 25 99 27 106 C28 109 31 110 35 110 L85 110 C89 110 92 109 93 106 C95 99 91 88.5 79 83Z';
const THIGH = 'M19.5 102 C17.5 92 24 85 33 85.5 C42 86 46.5 95 45.5 103 C45 107.5 41.5 110 37.5 110 L26 110 C22 110 20 106.5 19.5 102Z';
const FOOT = 'M12.5 106.8 C12.5 103.2 17.5 101.8 24.5 102.2 C31 102.6 36.5 104.4 36.5 107.4 C36.5 110 31.5 111.2 24 111.2 C17 111.2 12.5 109.8 12.5 106.8Z';
const TOES = 'M17.5 107.6 L16.9 110.6 M22 108 L21.7 111 M26.6 108 L26.6 111';
const BELLY = 'M60 88.5 C69.5 88.5 75.5 95 75.5 102 C75.5 107 71 110 60 110 C49 110 44.5 107 44.5 102 C44.5 95 50.5 88.5 60 88.5Z';
const BODY_SHADE = 'M79 83 C91 88.5 95 99 93 106 C92 109 89 110 85 110 C88.5 102 88 91 76 85Z';
// Le braccia (tubi col contorno): a riposo le manine stanno in grembo; da felice la sinistra saluta.
const ARM_REST = 'M34.5 87 C25 93 26 103.5 44.5 105';
const ARM_UP = 'M34.5 88 C22 89.5 13.5 78 15.5 56';
const HAND = (x, y) => `M${f(x - 4.8)} ${f(y)} C${f(x - 4.8)} ${f(y - 3.6)} ${f(x - 2)} ${f(y - 5)} ${f(x)} ${f(y - 5)} C${f(x + 3.2)} ${f(y - 5)} ${f(x + 5)} ${f(y - 2.6)} ${f(x + 5)} ${f(y + .2)} C${f(x + 5)} ${f(y + 3.4)} ${f(x + 2.6)} ${f(y + 4.8)} ${f(x)} ${f(y + 4.8)} C${f(x - 2.8)} ${f(y + 4.8)} ${f(x - 4.8)} ${f(y + 3.2)} ${f(x - 4.8)} ${f(y)}Z`;
// La coda: due pose con gli stessi comandi (su = ricciolo alto, giù = arrotolata a terra), in mezzo si mescolano.
const TAIL_UP = 'M83 104.5 C97 107 109.5 101.5 110.5 90.5 C111.5 81.5 103.5 78.5 99.6 82.6 C96.6 85.8 99 91 103.4 89.6';
const TAIL_DN = 'M83 106.5 C95 110 107.5 110.5 112.5 106 C116.5 102.5 113.5 97.5 109.5 98.6 C106.5 99.4 106.5 103.6 109.8 103.8';
const blend = (a, b, k) => { const B = b.match(/-?\d*\.?\d+/g); let i = 0; return a.replace(/-?\d*\.?\d+/g, (n) => f(lerp(+n, +B[i++], k))); };
// La banana rubata, stretta nella mano alzata.
const BANANA = 'M12.6 55.5 C7.8 50.5 7.8 41.5 13.2 35.6 C14.4 34.4 16.2 35 15.9 36.6 C13.9 41.5 14.6 48.5 19.4 53.6Z';
// Tubo con contorno: prima il contorno largo, poi il riempimento.
const tube = (d, fill, w) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${f(w + 2 * LW)}" stroke-linecap="round"/>`
  + `<path d="${d}" fill="none" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;

export default {
  id: 'bongo',
  head: { top: 37 },
  noTuft: true,   // ha già il suo ciuffetto
  slim: .9,
  draw({ c, expr, droop: d, puff, g }) {
    const fur = soft('bongo-fur', c.b1);
    const face = soft('bongo-face', c.bl, { hi: '#fff6ea', lo: mix(c.bl, c.b1, .3), cy: .35 });
    const skin = soft('bongo-skin', c.bl, { hi: '#fff3e4', lo: mix(c.bl, c.b1, .35) });
    const inner = soft('bongo-inner', mix(c.bl, '#ff9f9f', .22), { cx: .5, cy: .55, lo: mix(c.bl, c.b1, .45) });
    const defs = fur.def + face.def + skin.def + inner.def;

    // la coda: alta col ricciolo e scodinzola se è felice, arrotolata a terra se è giù
    const td = Math.min(1, d * 1.2), tail = blend(TAIL_UP, TAIL_DN, td);
    const tailSvg = `<g transform="rotate(${f(puff ? -7 : 0)} 84 105)"><g class="${puff ? 'wag' : ''}">${tube(tail, c.b1, 5.6)}`
      + `<path d="${tail}" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".22" transform="translate(-.8 -1)"/></g></g>`;

    // le orecchie tonde ai lati: su e un po' più aperte se è felice, giù se è triste
    const ea = puff ? 9 : -lerp(0, 24, d), ey = puff ? -1.5 : d * 3;
    const oneEar = (s) => {
      const m = (p) => (s < 0 ? p : mx(p)), px = s < 0 ? 31 : 89;
      return grow(px, 64, g, `<g transform="translate(0 ${f(ey)}) rotate(${f(s * ea)} ${px} 64)">`
        + shape(m('M21.5 54 C27.5 54 32 58.8 32 65 C32 71.2 27.5 76 21.5 76 C15.5 76 11 71.2 11 65 C11 58.8 15.5 54 21.5 54Z'), fur.url)
        + shape(m('M23 59 C26.5 59 28.4 62 28.4 65.4 C28.4 69 26.3 71.6 23 71.6 C19.4 71.6 16.6 68.8 16.6 65.2 C16.6 61.6 19.4 59 23 59Z'), inner.url, { w: LW2 })
        + `</g>`);
    };
    const back = grow(84, 106, g, tailSvg) + oneEar(-1) + oneEar(1)
      + shape(TUFT, fur.url, { w: LW2 + .4 });

    // le braccia lunghe (sotto la testa, così le spalle spariscono sotto il mento)
    const up = puff > 0;
    const armL = up ? ARM_UP : ARM_REST, handL = up ? [15.6, 53.6] : [45.4, 104.6];
    const banana = up && expr === 'happy'
      ? shape(BANANA, c.spot, { w: LW2 }) + `<path d="M15.9 36.6 l1.6 -2.4" stroke="${dark(c.b2, .2)}" stroke-width="2.4" stroke-linecap="round"/>`
        + `<path d="M11.6 49.5 C9.8 45.5 10 40.8 12.4 37.4" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round" opacity=".7"/>` : '';
    const handSvg = (x, y) => shape(HAND(x, y), skin.url, { w: LW2 + .2 })
      + `<path d="M${f(x - 1.6)} ${f(y - 1.6)} v2.6 M${f(x + 1.6)} ${f(y - 1.4)} v2.6" stroke="${mix(c.bl, c.b2, .55)}" stroke-width="1.1" stroke-linecap="round"/>`;
    const arms = tube(armL, fur.url, 7.2) + tube(mx(ARM_REST), fur.url, 7.2)
      + banana + handSvg(...handL) + handSvg(120 - 45.4, 104.6);
    const foot = (s) => {
      const m = (p) => s < 0 ? p : mx(p);
      return `<g class="pet-paw pet-paw-${s < 0 ? 'l' : 'r'}">${shape(m(FOOT), skin.url, { w: LW2 + .4 })}`
        + `<path d="${m(TOES)}" stroke="${mix(c.bl, c.b2, .5)}" stroke-width="1.2" stroke-linecap="round" fill="none"/></g>`;
    };

    const body = shape(TORSO, fur.url)
      + shape(THIGH, fur.url) + shape(mx(THIGH), fur.url)
      + `<path d="${BELLY}" fill="${face.url}"/>`
      + shade(BODY_SHADE, '#2b1838', .1)
      + foot(-1) + foot(1)
      + arms
      + shape(HEAD, fur.url)
      + `<path d="${MASK}" fill="${face.url}"/>`
      + shade(HEAD_SHADE, '#2b1838', .13)
      + `<path d="${HEAD}" fill="none" stroke="${LINE}" stroke-width="${LW}" stroke-linejoin="round"/>`
      + gloss(HEAD_GLOSS, .4);
    // il musetto rialzato, la punta di pelo tra gli occhi, le narici
    const front = `<path d="${MUZZLE}" fill="${light(c.bl, .35)}" stroke="${mix(c.bl, c.b1, .45)}" stroke-width="1.3"/>`
      + gloss('M51 74.6 C54 72.6 58 72 61 72.3 C57.5 73.2 54.5 74.4 52.4 76 C51.4 76.6 50.4 75.4 51 74.6Z', .7)
      + shade('M30 70 C31 76 33.5 80 37 83.5 C34 81.5 31.5 78 30 70Z M90 70 C89 76 86.5 80 83 83.5 C86 81.5 88.5 78 90 70Z', c.b1, .35);
    const nose = `<path d="M55.8 75.6 a1.5 1.05 0 1 0 3 0 a1.5 1.05 0 1 0 -3 0 M61.2 75.6 a1.5 1.05 0 1 0 3 0 a1.5 1.05 0 1 0 -3 0" fill="${dark(c.b2, .3)}"/>`;
    return { defs, back, body, front, nose, shape: `${HEAD} ${TORSO}`, shadowRx: 40 };
  },
};
