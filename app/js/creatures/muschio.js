// Muschio, l'orsetto del bosco (tappa 17): orecchie tonde, muso chiaro col nasone, un cuscinetto di muschio
// in testa con un germoglio, cuscinetti sotto le zampe e spore che brillano attorno.
import { soft, vgrad, shape, gloss, grow, mix, lerp } from './kit.js';
import { SHAPE, head, seat, mx } from './classiche-corpo.js';

const EAR = 'M31 33 C37.6 33 42.5 38 42.5 44.5 C42.5 51 37.6 56 31 56 C24.4 56 19.5 51 19.5 44.5 C19.5 38 24.4 33 31 33Z';
const EAR_IN = 'M31 38.5 C34.6 38.5 37 41.4 37 45 C37 48.6 34.6 51 31 51 C27.4 51 25 48.6 25 45 C25 41.4 27.4 38.5 31 38.5Z';
const MUZZLE = 'M60 69.5 C70 69.5 76.5 74.5 76.5 80.5 C76.5 86.5 69.5 90 60 90 C50.5 90 43.5 86.5 43.5 80.5 C43.5 74.5 50 69.5 60 69.5Z';
const NOSE = 'M54.4 73.8 C54.4 71 65.6 71 65.6 73.8 C65.6 76.8 62.4 78.4 60 78.4 C57.6 78.4 54.4 76.8 54.4 73.8Z';
const MOSS = 'M41 45 C36 41 38 34 44.5 34.5 C45.5 29 52 27 56 30.5 C59 26.5 66 26.5 68 31 C73 29 79.5 33 78 38.5 C83 40 83 46 79 47 C70 43.5 52 43 41 45Z';
const TAIL = 'M90 99 C92 93.5 99 93 101.5 97.5 C104 102 100 106.5 95 106 C91 105.5 89 102.5 90 99Z';

export default {
  id: 'muschio',
  head: { top: 37 },
  draw({ c, droop: d, puff, g }) {
    const fur = soft('muschio-fur', c.b1), moss = soft('muschio-moss', '#5fb84a', { hi: '#a6e07a', lo: '#3f8a30' });
    const muz = vgrad('muschio-muz', '#fbfff3', mix(c.bl, c.b1, .25));
    const defs = fur.def + moss.def + muz.def;
    const inEar = mix(c.bl, '#ffc0b8', .35);
    const er = puff ? 8 : lerp(0, -22, d);
    const ear = (s) => grow(s < 0 ? 36 : 84, 50, g, `<g transform="rotate(${(s * -er).toFixed(1)} ${s < 0 ? 38 : 82} 52)">${shape(s < 0 ? EAR : mx(EAR), fur.url)}<path d="${s < 0 ? EAR_IN : mx(EAR_IN)}" fill="${inEar}"/><path d="${s < 0 ? 'M27 41q3-2 6 0' : 'M87 41q-3-2-6 0'}" fill="none" stroke="#fff" stroke-width="1.5" opacity=".55" stroke-linecap="round"/></g>`);
    const spores = [[16, 52, 0], [105, 60, .7], [98, 36, 1.3], [22, 86, .4], [101, 88, 1.8]].map(([x, y, t]) =>
      `<circle class="twinkle" style="animation-delay:${t}s" cx="${x}" cy="${y}" r="1.7" fill="#f8ffd8" stroke="#d8ff8a" stroke-width="3.6" stroke-opacity=".4"/>`).join('');
    const sprout = `<path d="M61 32 C61 28 61.5 25.5 63 23" stroke="#3f8a30" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
      + shape('M63 23.5 C64 19 69 17.5 72 19 C70.5 23 66.5 24.5 63 23.5Z', '#7fd05a', { w: 1.5 })
      + shape('M62.4 24.5 C59.5 21.5 55 21.8 53.5 23.8 C56 26.6 60 26.4 62.4 24.5Z', '#6fc456', { w: 1.5 });
    const glow = `<circle class="twinkle" cx="50" cy="36.5" r="1.5" fill="#fff6a8"/><circle class="twinkle" style="animation-delay:.8s" cx="70.5" cy="37" r="1.3" fill="#fff6a8"/>`;
    const mossTop = grow(60, 42, g, `<g transform="translate(0 ${(d * 2.5).toFixed(1)})">${shape(MOSS, moss.url)}${gloss('M45 37 C47 33.5 51 32 54 33 C51 34 48 35.5 46.5 38Z', .45)}
      <path d="M47 40q4-3 8-2M65 36q5-1 8 2" fill="none" stroke="#c9eda0" stroke-width="1.2" opacity=".67" stroke-linecap="round"/>
      <g fill="#d5f1a7" opacity=".85"><circle cx="52" cy="37" r=".9"/><circle cx="70" cy="39" r=".8"/></g>${glow}${sprout}</g>`);
    return {
      defs,
      aura: spores,
      back: ear(-1) + ear(1) + grow(92, 100, g, `<g class="${puff ? 'wag' : ''}">${shape(TAIL, fur.url)}</g>`),
      body: seat({ fur: fur.url, belly: c.bl, pad: inEar }) + head(fur.url),
      front: `<path d="${MUZZLE}" fill="${muz.url}"/><path d="M45 83Q60 89 75 83Q72 89 60 90Q48 89 45 83Z" fill="${mix(c.bl, c.b1, .42)}" opacity=".35"/>` + mossTop,
      nose: shape(NOSE, '#3b2a2a', { w: 1.6 }) + `<ellipse cx="57.6" cy="73" rx="2.4" ry="1.2" fill="#fff" opacity=".7"/>`,
      shape: SHAPE,
      shadowRx: 40,
    };
  },
};
