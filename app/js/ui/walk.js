// Modulo "walk": interfaccia. La mappa del quartiere, il guinzaglio sul gancio, l'uscita e il rientro
// in scena, la scheda del regalo e la collezione dei tesori.
import { DESTS, DEST, TREASURES, MONTHLY, TREASURE, RARITY, FRIEND, canWalk, monthlyFor, foundCount, rarityOf, friendRarity } from '../features/walk.js';
import * as RAR from '../rarity.js';
import { ITEMS as HOME_ITEMS } from '../features/home.js';
import { ITEMS as WARD_ITEMS } from '../features/wardrobe.js';

const INK = '#2b1838';
const K = `stroke="${INK}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;
const K1 = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" fill="none"`;
// Tratto con il contorno: una linea scura sotto e una colorata sopra.
const line = (d, c, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 3.4}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const SH = `<ellipse cx="30" cy="53" rx="17" ry="3.2" fill="${INK}" opacity=".1"/>`;
const shine = (x, y, rx = 4, ry = 2) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".65"/>`;
const acorn = (x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-7 0 q0 11 7 13 q7 -2 7 -13z" fill="#c98a4a" ${K}/><path d="M-9 0 q9 -9 18 0 q-9 3 -18 0z" fill="#8a5a3c" ${K}/></g>`;
const daisy = (x, y, r = 4) => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${-r}" rx="${r * 0.55}" ry="${r * 0.8}" fill="#fff" stroke="${INK}" stroke-width="1.2" transform="rotate(${a})"/>`).join('')}<circle r="${r * 0.55}" fill="#ffc23d" stroke="${INK}" stroke-width="1.2"/></g>`;
const blossom = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0 C-5 -4 -4 -11 0 -10 C4 -11 5 -4 0 0Z" fill="#ffc3d3" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" transform="rotate(${a})"/>`).join('')}<circle r="2.2" fill="#ff8fa8"/></g>`;
const heart = 'M30 50 C8 36 10 14 22 14 C27 14 30 18 30 22 C30 18 33 14 38 14 C50 14 52 36 30 50Z';

// ---------- i tesori (viewBox 0 0 60 60) ----------
export const ART = {
  rametto: `${SH}${line('M12 46 L48 14', '#9a6a40', 5)}${line('M31 29 L38 40', '#9a6a40', 3.4)}<path d="M38 40 C46 40 48 46 46 50 C40 50 36 46 38 40Z" fill="#7fcf6a" ${K}/>`,
  sasso: `${SH}<path d="M12 40 C10 28 22 22 32 23 C44 24 50 32 48 40 C46 48 16 50 12 40Z" fill="#b6b0c4" ${K}/>${shine(24, 30, 7, 2.6)}<path d="M36 40 q4 -1 6 -4" ${K1} opacity=".35"/>`,
  piuma: `${SH}<path d="M16 50 C14 34 26 16 44 8 C48 26 34 44 16 50Z" fill="#cfcbdc" ${K}/><path d="M16 50 Q30 32 44 8" ${K1}/><path d="M27 34 l-6 -3 M32 26 l-5 -4 M30 38 l5 2 M35 30 l6 1" ${K1} opacity=".5"/>`,
  pigna: `${SH}<path d="M30 12 C46 18 46 42 30 51 C14 42 14 18 30 12Z" fill="#b87a45" ${K}/><path d="M21 22 Q30 28 39 22 M18 31 Q30 38 42 31 M20 40 Q30 47 40 40 M30 14 V50" ${K1} opacity=".7"/><path d="M30 12 V6" ${K}/>`,
  foglia: `${SH}<path d="M12 48 C10 26 28 10 50 10 C52 32 36 50 12 48Z" fill="#ec6244" ${K}/><path d="M12 48 Q30 32 46 14 M24 37 L22 27 M30 31 L40 32 M34 25 L32 17" ${K1}/>${shine(36, 18, 4, 1.8)}`,
  soffione: `${SH}${line('M30 52 Q27 42 30 26', '#69b54f', 2.6)}<circle cx="30" cy="20" r="15" fill="#fff" stroke="#cfc6dc" stroke-width="1.6" stroke-dasharray="2.5 3"/>${Array.from({ length: 10 }, (_, i) => { const a = i * 36 * Math.PI / 180; return `<path d="M30 20 L${(30 + Math.cos(a) * 12).toFixed(1)} ${(20 + Math.sin(a) * 12).toFixed(1)}" stroke="#d9d0e4" stroke-width="1.2"/>`; }).join('')}<circle cx="30" cy="20" r="3" fill="#e8d98a" ${K}/>`,
  ghianda2: `${SH}<path d="M24 22 Q30 10 36 22" ${K1}/>${acorn(22, 26, -18)}${acorn(38, 26, 18)}${shine(20, 33, 1.6, 3)}`,
  lumachina: `${SH}<circle cx="30" cy="32" r="17" fill="#f2c27c" ${K}/><path d="M30 32 m-3 0 a3 3 0 1 1 6 0 a6 6 0 1 1 -12 0 a10 10 0 1 1 20 0 a13.5 13.5 0 0 1 -6 11" ${K1}/>${shine(22, 22, 4, 2)}`,
  panino: `${SH}<ellipse cx="30" cy="36" rx="21" ry="14" fill="#e8a457" ${K}/><path d="M16 38 Q30 46 44 38" stroke="#c9803a" stroke-width="2" fill="none" opacity=".6"/><path d="M19 30 Q24 25 29 30 M31 30 Q36 25 41 30" stroke="#fff1d6" stroke-width="3" fill="none" stroke-linecap="round"/><g fill="#fff6e3"><ellipse cx="24" cy="36" rx="1.4" ry=".8"/><ellipse cx="34" cy="37" rx="1.4" ry=".8"/><ellipse cx="29" cy="33" rx="1.4" ry=".8"/></g>`,
  zucchero: `${SH}<g transform="rotate(-10 30 32)"><rect x="15" y="18" width="30" height="28" rx="3" fill="#fff" ${K}/><rect x="15" y="26" width="30" height="10" fill="#ff8fa8"/><rect x="15" y="18" width="30" height="28" rx="3" fill="none" ${K}/><path d="M15 21 l3 -3 3 3 3 -3 3 3 3 -3 3 3 3 -3 3 3 3 -3" ${K1}/><text x="30" y="34.5" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="7" font-weight="700" fill="#fff">ZUCCHERO</text></g>`,
  conchiglia: `${SH}<path d="M30 50 L10 28 Q30 4 50 28Z" fill="#ffd5c6" ${K}/><path d="M30 50 L18 20 M30 50 L30 14 M30 50 L42 20 M30 50 L13 28 M30 50 L47 28" ${K1} opacity=".55"/><path d="M24 50 h12 l-3 -6 h-6z" fill="#ffb9a4" ${K}/>`,
  petalo: `${SH}<path d="M30 50 C10 40 10 16 24 13 Q30 18 36 13 C50 16 50 40 30 50Z" fill="#ff8fa8" ${K}/><path d="M30 46 Q28 32 30 20" stroke="#fff" stroke-width="2" fill="none" opacity=".55" stroke-linecap="round"/>${shine(22, 24, 3, 5)}`,
  nastro: `${SH}<path d="M30 30 L22 50 L27 47 L30 52 Z M30 30 L38 50 L33 47 L30 52Z" fill="#5fa8ff" ${K}/><path d="M30 30 C18 14 8 22 12 30 C16 40 26 34 30 30Z M30 30 C42 14 52 22 48 30 C44 40 34 34 30 30Z" fill="#7cbaff" ${K}/><circle cx="30" cy="30" r="4.5" fill="#5fa8ff" ${K}/>`,
  bottone: `${SH}<circle cx="30" cy="31" r="17" fill="#a98cff" ${K}/><circle cx="30" cy="31" r="12" fill="none" stroke="${INK}" stroke-width="1.4" opacity=".35"/><g fill="${INK}"><circle cx="26" cy="27" r="2.2"/><circle cx="34" cy="27" r="2.2"/><circle cx="26" cy="35" r="2.2"/><circle cx="34" cy="35" r="2.2"/></g>${shine(23, 20, 4, 1.8)}`,
  quadrifoglio: `${SH}${line('M30 30 Q36 42 30 53', '#4fa846', 2.6)}${[0, 90, 180, 270].map(a => `<path d="M30 30 C22 24 22 12 28 12 Q30 13 30 16 Q30 13 32 12 C38 12 38 24 30 30Z" fill="#5fc25a" ${K} transform="rotate(${a + 45} 30 30)"/>`).join('')}<circle cx="30" cy="30" r="2" fill="#3f8f38"/>${shine(22, 20, 2.4, 1.4)}`,
  biglia: `${SH}<circle cx="30" cy="31" r="17" fill="#8fd8ff" ${K}/><path d="M18 34 C22 24 30 40 36 28 C40 20 44 26 44 30" stroke="#ff8fa8" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M20 40 C26 36 34 44 42 36" stroke="#ffc23d" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="30" cy="31" r="17" fill="none" ${K}/>${shine(23, 22, 5, 2.6)}`,
  cuoresasso: `${SH}<path d="${heart}" fill="#c9b3c9" ${K}/>${shine(22, 22, 5, 2.4)}<path d="M36 40 q4 -3 5 -8" ${K1} opacity=".35"/>`,
  aquilone: `<path d="M30 44 Q36 48 34 52 Q40 54 42 58" ${K1}/><path d="M33 49 l-3 2 3 1z M39 55 l-3 1 3 2z" fill="#ffc23d" stroke="${INK}" stroke-width="1"/><path d="M30 6 L48 24 L30 44 L12 24Z" fill="#ff8fa8" ${K}/><path d="M30 6 L48 24 L30 24Z M30 24 L12 24 L30 44Z" fill="#ffc23d"/><path d="M30 6 L48 24 L30 44 L12 24Z M30 6 V44 M12 24 H48" fill="none" ${K}/>`,
  piumairone: `${SH}<path d="M10 54 C14 36 28 14 52 4 C54 26 36 46 10 54Z" fill="#fbfaff" ${K}/><path d="M42 8 C48 6 52 4 52 4 C53 12 51 18 48 22 C46 16 44 12 42 8Z" fill="#6b6f86"/><path d="M10 54 Q32 32 52 4" ${K1}/><path d="M10 54 C14 36 28 14 52 4 C54 26 36 46 10 54Z" fill="none" ${K}/>`,
  cornetto: `${SH}<path d="M8 40 Q12 18 30 15 Q48 18 52 40 Q46 32 40 34 Q36 26 30 26 Q24 26 20 34 Q14 32 8 40Z" fill="#f0a44a" ${K}/><path d="M20 34 Q22 22 30 18 Q38 22 40 34 M30 18 V26" ${K1} opacity=".6"/>${shine(26, 20, 4, 1.6)}`,
  girasole: `${SH}${line('M30 34 Q28 44 30 54', '#4fa846', 3)}<path d="M30 46 C36 40 42 42 42 46 C38 48 34 48 30 46Z" fill="#5fc25a" ${K}/>${Array.from({ length: 12 }, (_, i) => `<ellipse cx="30" cy="9" rx="4" ry="7.5" fill="#ffc23d" stroke="${INK}" stroke-width="1.4" transform="rotate(${i * 30} 30 22)"/>`).join('')}<circle cx="30" cy="22" r="8" fill="#8a5a3c" ${K}/><g fill="#5a3a24"><circle cx="27" cy="20" r="1"/><circle cx="32" cy="19" r="1"/><circle cx="31" cy="24" r="1"/><circle cx="27" cy="25" r="1"/></g>`,
  cristallo: `${SH}<path d="M18 52 L14 30 L22 18 L28 30 L26 52Z" fill="#d9ccff" ${K}/><path d="M26 52 L28 24 L36 6 L44 24 L40 52Z" fill="#b9a2ff" ${K}/><path d="M38 52 L42 34 L48 28 L52 38 L48 52Z" fill="#e8e0ff" ${K}/><path d="M36 6 L36 52 M22 18 L21 52" ${K1} opacity=".4"/>${shine(32, 22, 1.6, 5)}`,
  campanello: `${SH}<path d="M22 12 Q30 6 38 12" stroke="#ff8fa8" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M14 44 Q18 40 18 28 Q18 14 30 14 Q42 14 42 28 Q42 40 46 44Z" fill="#ffc23d" ${K}/><circle cx="30" cy="47" r="4" fill="#e0a12a" ${K}/>${shine(24, 24, 2.6, 5)}`,
  chiave: `${SH}<circle cx="18" cy="30" r="9" fill="#ffd05a" ${K}/><circle cx="18" cy="30" r="3.5" fill="#fff6f8" ${K}/><path d="M27 30 H50 M44 30 V37 M50 30 V39 M38 30 V35" fill="none" stroke="${INK}" stroke-width="6.4" stroke-linecap="round"/><path d="M27 30 H50 M44 30 V37 M50 30 V39 M38 30 V35" fill="none" stroke="#ffd05a" stroke-width="3" stroke-linecap="round"/><path d="M46 12 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z" fill="#ffc23d" stroke="${INK}" stroke-width="1"/>`,
  moneta: `${SH}<circle cx="30" cy="31" r="18" fill="#e3b247" ${K}/><circle cx="30" cy="31" r="13" fill="none" stroke="${INK}" stroke-width="1.4" opacity=".5"/><path d="M30 22 l2.6 5.6 6 .8 -4.4 4.2 1.1 6 -5.3 -2.9 -5.3 2.9 1.1 -6 -4.4 -4.2 6 -.8z" fill="#f6d27a" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M44 18 l3 -2 M47 26 l3 0" ${K1} opacity=".6"/>`,
  bottiglia: `${SH}<g transform="rotate(-30 30 32)"><path d="M22 18 H38 V46 Q38 52 30 52 Q22 52 22 46Z" fill="#bfe9e1" opacity=".9" ${K}/><path d="M26 18 V10 H34 V18" fill="#bfe9e1" ${K}/><rect x="25.5" y="5" width="9" height="7" rx="2" fill="#c98a4a" ${K}/><rect x="25" y="26" width="10" height="18" rx="2" fill="#fff3d6" ${K}/><path d="M27 31 h6 M27 35 h6 M27 39 h4" stroke="#c98a4a" stroke-width="1.2"/>${shine(35, 30, 1.4, 6)}</g>`,
  corona: `${SH}<ellipse cx="30" cy="34" rx="20" ry="11" fill="none" stroke="#5fae4a" stroke-width="4"/>${[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const a = i / 8 * Math.PI * 2; return daisy(30 + Math.cos(a) * 20, 34 + Math.sin(a) * 11, 4.4); }).join('')}`,
  fischietto: `${SH}<path d="M14 26 Q12 18 20 18 H40 Q48 18 48 28 Q48 40 36 40 Q28 40 26 34 H18 Q14 34 14 26Z" fill="#cf9354" ${K}/><path d="M48 24 H54 V32 H48" fill="#b07a40" ${K}/><circle cx="34" cy="29" r="4" fill="${INK}"/><path d="M18 26 q-6 10 4 16" ${K1}/>${shine(26, 22, 6, 1.6)}`,
  // leggendari
  stella: `${SH}<path d="M20 16 H40 V14 Q40 10 36 10 H24 Q20 10 20 14Z" fill="#c98a5a" ${K}/><path d="M18 18 H42 V46 Q42 52 36 52 H24 Q18 52 18 46Z" fill="#dff3ff" fill-opacity=".7" ${K}/><circle cx="30" cy="34" r="11" fill="#ffd34d" opacity=".35"/><path d="M30 25 L32.6 31 L39 31.6 L34.2 35.8 L35.6 42 L30 38.8 L24.4 42 L25.8 35.8 L21 31.6 L27.4 31Z" fill="#ffd34d" ${K}/><path d="M22 22 v20" stroke="#fff" stroke-width="2.4" opacity=".8" stroke-linecap="round"/><g fill="#fff6a8"><circle cx="38" cy="24" r="1.4"/><circle cx="23" cy="46" r="1.2"/></g>`,
  perla: `${SH}<path d="M10 40 Q12 24 30 22 Q48 24 50 40 Q30 34 10 40Z" fill="#ffd0da" ${K}/><path d="M10 40 Q30 52 50 40 Q30 46 10 40Z" fill="#ffb3c5" ${K}/><circle cx="30" cy="36" r="8" fill="#fbf7ff" ${K}/><circle cx="27.5" cy="33.5" r="2.4" fill="#fff"/><path d="M18 28 q4 -3 8 -4 M34 24 q5 1 8 4" ${K1} opacity=".5"/><g fill="#c6d2ff"><circle cx="44" cy="18" r="1.6"/><circle cx="16" cy="20" r="1.2"/></g>`,
  biscottoro: `${SH}<circle cx="30" cy="32" r="17" fill="#ffc23d" ${K}/><circle cx="30" cy="32" r="12" fill="none" stroke="#f0a92a" stroke-width="2" stroke-dasharray="3 3"/><path d="M30 24 L32 29 L37 29.4 L33.2 32.6 L34.4 37.6 L30 35 L25.6 37.6 L26.8 32.6 L23 29.4 L28 29Z" fill="#fff2a8"/><path d="M18 24 q3 -5 8 -7" stroke="#fff" stroke-width="2.4" fill="none" opacity=".7" stroke-linecap="round"/><g fill="#fff6a8"><circle cx="48" cy="16" r="1.6"/><circle cx="12" cy="46" r="1.3"/></g>`,
  // oggetti del mese
  mese01: `${SH}<path d="M18 44 V26 Q18 12 30 12 Q42 12 42 24 V44Z" fill="#e8453c" ${K}/><path d="M18 30 Q10 28 12 20 Q14 14 20 18" fill="#e8453c" ${K}/><rect x="16" y="40" width="28" height="10" rx="4" fill="#fff" ${K}/><path d="M22 24 h4 M30 26 h4 M24 32 h4" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`,
  mese02: `${SH}<path d="${heart}" fill="#ff8fa8" ${K}/><path d="M30 22 V48" stroke="#fff" stroke-width="1.6" stroke-dasharray="2 2.5" opacity=".8"/><g fill="#fff"><circle cx="19" cy="24" r="1.4"/><circle cx="41" cy="24" r="1.4"/><circle cx="22" cy="36" r="1.4"/><circle cx="38" cy="36" r="1.4"/></g>`,
  mese03: `${SH}<path d="M30 40 C20 50 12 44 14 38 C20 36 26 38 30 40Z M30 40 C40 50 48 44 46 38 C40 36 34 38 30 40Z" fill="#7fcf6a" ${K}/>${[0, 72, 144, 216, 288].map(a => `<path d="M30 26 C24 20 22 10 30 12 C38 10 36 20 30 26Z" fill="#fff08a" ${K} transform="rotate(${a} 30 26)"/>`).join('')}<circle cx="30" cy="26" r="3.6" fill="#ff9a3d" ${K}/>`,
  mese04: `${SH}${blossom(20, 22, 1.1)}${blossom(40, 26, 1)}${blossom(28, 40, 1.15)}`,
  mese05: `${SH}<path d="M30 52 C14 44 14 24 30 22 C46 24 46 44 30 52Z" fill="#ff4f5e" ${K}/><path d="M30 22 L22 16 L28 20 L30 12 L32 20 L38 16Z" fill="#5fc25a" ${K}/><g fill="#ffe7a8"><circle cx="24" cy="32" r="1.2"/><circle cx="34" cy="31" r="1.2"/><circle cx="29" cy="38" r="1.2"/><circle cx="36" cy="40" r="1.2"/><circle cx="23" cy="41" r="1.2"/><circle cx="30" cy="46" r="1.2"/></g>`,
  mese06: `${SH}<path d="M20 38 Q24 20 34 8 Q36 22 42 40" ${K1} stroke-width="2.2"/><path d="M34 8 C42 6 48 10 46 16 C40 16 36 14 34 8Z" fill="#5fc25a" ${K}/><circle cx="19" cy="42" r="9" fill="#e8253c" ${K}/><circle cx="42" cy="43" r="9" fill="#e8253c" ${K}/>${shine(16, 39, 2.4, 1.6)}${shine(39, 40, 2.4, 1.6)}`,
  mese07: `${SH}<path d="M8 26 H52" ${K}/><path d="M10 26 H27 Q28 40 18 40 Q9 40 10 26Z M33 26 H50 Q51 40 42 40 Q32 40 33 26Z" fill="#3a3550" ${K}/><path d="M14 30 l4 -2 M37 30 l4 -2" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/><path d="M27 28 Q30 25 33 28" ${K1}/>`,
  mese08: `${SH}<path d="M8 22 A22 22 0 0 0 52 22Z" fill="#4fa846" ${K}/><path d="M12 22 A18 18 0 0 0 48 22Z" fill="#fff6d6"/><path d="M14 22 A16 16 0 0 0 46 22Z" fill="#ff5a6e"/><path d="M8 22 H52" ${K}/><g fill="${INK}"><ellipse cx="22" cy="28" rx="1.2" ry="2"/><ellipse cx="30" cy="32" rx="1.2" ry="2"/><ellipse cx="38" cy="28" rx="1.2" ry="2"/><ellipse cx="26" cy="35" rx="1.2" ry="2"/><ellipse cx="34" cy="35" rx="1.2" ry="2"/></g>`,
  mese09: `${SH}<g transform="rotate(-40 30 30)"><rect x="10" y="25" width="34" height="10" fill="#ffc23d" ${K}/><path d="M44 25 L54 30 L44 35Z" fill="#f6d9b0" ${K}/><path d="M51 28.5 L54 30 L51 31.5Z" fill="${INK}"/><rect x="4" y="25" width="7" height="10" rx="2" fill="#ff8fa8" ${K}/><path d="M10 30 H44" stroke="#e0a12a" stroke-width="1.4"/></g>`,
  mese10: `${SH}<path d="M30 12 C40 18 48 30 46 40 C44 50 16 50 14 40 C12 30 20 18 30 12Z" fill="#8a4f2c" ${K}/><path d="M15 40 C20 46 40 46 45 40 C44 50 16 50 15 40Z" fill="#e7c49a" ${K}/><path d="M30 12 l-1 -5" ${K}/>${shine(24, 24, 3, 5)}`,
  mese11: `${SH}<path d="M24 34 Q22 46 22 50 H38 Q38 46 36 34Z" fill="#fff3d6" ${K}/><path d="M8 34 Q10 12 30 12 Q50 12 52 34Z" fill="#e8453c" ${K}/><g fill="#fff"><circle cx="20" cy="24" r="3.4"/><circle cx="32" cy="18" r="2.8"/><circle cx="41" cy="27" r="3"/><circle cx="28" cy="29" r="2"/></g>`,
  mese12: `${SH}<path d="M30 4 V12" ${K1}/><rect x="25" y="10" width="10" height="7" rx="1.5" fill="#ffc23d" ${K}/><circle cx="30" cy="34" r="17" fill="#e8253c" ${K}/><path d="M14 30 Q30 38 46 30 M14 38 Q30 46 46 38" stroke="#ffc23d" stroke-width="3" fill="none"/><circle cx="30" cy="34" r="17" fill="none" ${K}/>${shine(23, 26, 4, 2.4)}`,
};

// ---------- le mete (viewBox 0 0 80 64) ----------
const PLACE = {
  parco: `<ellipse cx="40" cy="54" rx="34" ry="8" fill="#a6dd8a" ${K}/><rect x="17" y="30" width="5" height="22" rx="2" fill="#9a6a40" ${K}/><circle cx="20" cy="22" r="14" fill="#6cc35a" ${K}/><circle cx="14" cy="17" r="3" fill="#fff" opacity=".4"/><path d="M38 44 H66 M40 44 V52 M64 44 V52 M38 38 H66" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M38 44 H66 M40 44 V52 M64 44 V52 M38 38 H66" stroke="#c98a4a" stroke-width="3.6" stroke-linecap="round"/>${daisy(30, 54, 2.6)}${daisy(70, 56, 2.4)}`,
  panetteria: `<ellipse cx="40" cy="58" rx="32" ry="4" fill="${INK}" opacity=".1"/><rect x="12" y="20" width="56" height="38" rx="4" fill="#fff1d6" ${K}/><path d="M8 22 L14 10 H66 L72 22Z" fill="#fff" ${K}/>${[0, 1, 2, 3, 4].map(i => `<path d="M${14 + i * 12} 10 L${10 + i * 12.8} 22 H${16.4 + i * 12.8} L${20 + i * 12} 10Z" fill="#ff8fa8"/>`).join('')}<path d="M8 22 L14 10 H66 L72 22Z" fill="none" ${K}/><path d="M8 22 Q14 28 20 22 Q26 28 32 22 Q38 28 44 22 Q50 28 56 22 Q62 28 72 22" fill="#ff8fa8" ${K}/><rect x="18" y="32" width="24" height="16" rx="3" fill="#cfeeff" ${K}/><ellipse cx="25" cy="44" rx="5" ry="3.4" fill="#e8a457" ${K}/><ellipse cx="35" cy="44" rx="5" ry="3.4" fill="#e8a457" ${K}/><rect x="48" y="32" width="14" height="26" rx="2" fill="#c98a4a" ${K}/><circle cx="58" cy="46" r="1.4" fill="${INK}"/>`,
  lago: `<ellipse cx="40" cy="44" rx="34" ry="15" fill="#8fd0f0" ${K}/><path d="M22 42 q5 -3 10 0 M42 50 q5 -3 10 0 M48 38 q4 -2 8 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M10 46 V24 M14 46 V30 M8 46 V32" stroke="#4fa846" stroke-width="2.6" stroke-linecap="round"/><ellipse cx="10" cy="24" rx="2.2" ry="5" fill="#8a5a3c" ${K}/><g transform="translate(52 40)"><path d="M-10 0 Q-10 8 0 8 Q10 8 10 0 Q4 2 0 -2 Q-6 2 -10 0Z" fill="#fff" ${K}/><circle cx="6" cy="-6" r="5" fill="#fff" ${K}/><path d="M10 -6 l5 1 -5 1.6z" fill="#ffc23d" ${K}/><circle cx="7" cy="-7" r="1" fill="${INK}"/></g>`,
  collina: `<path d="M4 58 Q24 10 46 20 Q62 26 76 58Z" fill="#8fd47a" ${K}/><path d="M40 56 Q34 46 42 40 Q50 34 42 26" stroke="#f6e3c4" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-dasharray="4 3"/><path d="M42 20 V4" ${K}/><path d="M42 4 L56 8 L42 12Z" fill="#ffc23d" ${K}/><rect x="61" y="36" width="4" height="10" fill="#9a6a40" ${K}/><circle cx="63" cy="32" r="7" fill="#5fae4a" ${K}/>`,
  mercato: `<ellipse cx="40" cy="58" rx="32" ry="4" fill="${INK}" opacity=".1"/><path d="M16 22 V56 M64 22 V56" ${K}/><path d="M10 22 L16 8 H64 L70 22Z" fill="#fff" ${K}/>${[0, 1, 2, 3].map(i => `<path d="M${16 + i * 12} 8 L${10 + i * 15} 22 H${17.5 + i * 15} L${22 + i * 12} 8Z" fill="#ffc23d"/>`).join('')}<path d="M10 22 L16 8 H64 L70 22Z" fill="none" ${K}/><rect x="12" y="38" width="56" height="8" rx="2" fill="#c98a4a" ${K}/>${[[22, '#ff8fa8'], [34, '#a98cff'], [46, '#ff6a5c'], [58, '#ffc23d']].map(([x, c]) => `<path d="M${x - 4} 38 l1 -6 h6 l1 6z" fill="#e8a070" ${K}/><circle cx="${x - 2}" cy="28" r="3.4" fill="${c}" ${K}/><circle cx="${x + 2}" cy="27" r="3" fill="${c}" ${K}/>`).join('')}<path d="M20 46 V56 M60 46 V56" ${K}/>`,
};
// Il disegno di una meta da solo (la festa di sblocco e i lucchetti, js/ui/levels.js).
export const placeSvg = (id) => (PLACE[id] ? `<svg viewBox="0 0 80 64" aria-hidden="true">${PLACE[id]}</svg>` : '');
const HOUSE = `<ellipse cx="0" cy="20" rx="26" ry="5" fill="${INK}" opacity=".12"/><rect x="-18" y="-6" width="36" height="26" rx="3" fill="#fff6f8" ${K}/><path d="M-24 -4 L0 -24 L24 -4Z" fill="#ff8fa8" ${K}/><rect x="-6" y="6" width="12" height="14" rx="2" fill="#c98a4a" ${K}/><rect x="-15" y="0" width="7" height="7" rx="1.5" fill="#ffe9a8" ${K}/><path d="M${-1} -12 a3 3 0 0 1 2 0" fill="none"/><path d="M-3 -13 C-3 -16 0 -16 0 -14 C0 -16 3 -16 3 -13 C3 -11 0 -9 0 -9 C0 -9 -3 -11 -3 -13Z" fill="#fff"/>`;
// Posizione delle mete sulla mappa (viewBox 0 0 340 290), la casa al centro.
const SPOT = { parco: [66, 66], panetteria: [276, 62], lago: [66, 206], collina: [282, 196], mercato: [176, 250] };
const HOME = [172, 140];

const ICON = `<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M8 10 C2 18 8 26 16 24 L28 32" fill="none" stroke="#ff8fa8" stroke-width="4" stroke-linecap="round"/><circle cx="8" cy="10" r="4" fill="none" stroke="${INK}" stroke-width="2.4"/><g transform="translate(27 26)" fill="#ffc23d" stroke="${INK}" stroke-width="1.8"><ellipse cx="0" cy="4" rx="6" ry="5"/><circle cx="-6" cy="-3" r="2.4"/><circle cx="-2" cy="-6.5" r="2.4"/><circle cx="3" cy="-6.5" r="2.4"/><circle cx="7" cy="-3" r="2.4"/></g></svg>`;
const PAW = `<svg viewBox="-10 -10 20 20" width="16" height="16" aria-hidden="true"><g fill="currentColor"><ellipse cx="0" cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g></svg>`;
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const RCOL = { c: '#efdbe3', u: '#a8e6bf', r: '#8fd0ff', v: '#c7aef0', l: '#ffc23d', m: '#ff8fa8' };

const CSS = `
.wk-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 0 44px 10px 0; }
.wk-top h2 { margin: 0 !important; }
.wk-pill { border: 0; border-radius: 99px; padding: 6px 12px; background: #fff3d6; color: #8a5a3c; font: inherit; font-weight: 800; font-size: 14px; display: inline-flex; align-items: center; gap: 6px; }
.wk-map { display: block; width: 100%; height: auto; border-radius: 22px; background: #e6f4d6; box-shadow: inset 0 0 0 2px #cfe6b8; touch-action: manipulation; }
.wk-map [data-wk] { cursor: pointer; }
.wk-map .wk-spot { transition: transform .2s; transform-box: fill-box; transform-origin: center bottom; }
.wk-map .wk-spot.on { transform: scale(1.1); }
.wk-map .wk-spot.on .wk-lbl rect { fill: #ff8fa8; }
.wk-map .wk-spot.on .wk-lbl text { fill: #fff; }
.wk-map .wk-road { animation: wkDash 1.4s linear infinite; }
.wk-map .wk-road.on { stroke: #ff8fa8; stroke-width: 3.4; }
@keyframes wkDash { to { stroke-dashoffset: -18; } }
.wk-info { margin-top: 12px; border: 1px solid var(--line); background: var(--card); border-radius: 18px; padding: 12px 14px; }
.wk-info h3 { margin: 0 0 2px; font-family: Fredoka, Nunito, sans-serif; font-size: 20px; }
.wk-info p { margin: 4px 0; line-height: 1.35; }
.wk-info .wk-meta { display: flex; flex-wrap: wrap; gap: 6px; margin: 8px 0 10px; }
.wk-info .wk-meta span { background: #fff; border: 1px solid var(--line); border-radius: 99px; padding: 2px 10px; font-weight: 800; font-size: 13px; }
.wk-info .wk-meta span.m { background: #ffe1e8; border-color: #ffc3d3; }
.wk-go { width: 100%; }
.wk-map .wk-spot.lv .wk-art { filter: grayscale(1); opacity: .45; }
.wk-map .wk-spot.lv.on .wk-lbl rect { fill: #8a5cf6; }
.wk-info .wk-lock { background: #f6eff8; border-radius: 14px; padding: 8px 12px; font-weight: 800; color: #5b3aa8; margin: 6px 0 10px; }
.wk-no { color: var(--soft); font-weight: 800; text-align: center; margin: 8px 0 0 !important; }
.wk-count { font-family: Fredoka, Nunito, sans-serif; font-size: 18px; color: var(--soft); }
.wk-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; }
@media (min-width: 480px) { .wk-grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
.wk-cell { position: relative; border: 2px solid var(--line); background: #fff; border-radius: 16px; padding: 4px 2px 6px; display: grid; justify-items: center; gap: 0; font: inherit; color: inherit; min-width: 0; }
.wk-cell svg { width: 100%; max-width: 64px; height: auto; aspect-ratio: 1; }
.wk-cell small { font-size: 11px; font-weight: 800; line-height: 1.1; text-align: center; color: var(--soft); overflow: hidden; text-overflow: ellipsis; max-width: 100%; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; min-height: 2.2em; }
.wk-cell em { position: absolute; top: 3px; right: 5px; font-style: normal; font-weight: 800; font-size: 11px; color: #8a5a3c; }
.wk-cell.u { border-color: #c6ecd3; } .wk-cell.r { border-color: #bfe6ff; } .wk-cell.v { border-color: #d9c8f7; background: #faf6ff; } .wk-cell.l { border-color: #ffc23d; background: #fffaf0; box-shadow: 0 0 10px rgba(255,194,61,.4); } .wk-cell.m { border-color: #ffc3d3; }
.wk-find { display: inline-flex; align-items: center; gap: 8px; background: #fff6d6; border-radius: 14px; padding: 6px 12px; font-weight: 800; }
.wk-cell.sel { box-shadow: 0 0 0 3px #ff8fa8; }
.wk-cell.now { border-style: dashed; border-color: #ff8fa8; }
.wk-sil svg * { fill: #e9dfe8 !important; stroke: #e9dfe8 !important; }
.wk-sil small { color: #c2b2c4; }
.wk-detail { min-height: 3.2em; margin: 10px 0 14px; padding: 10px 12px; border-radius: 14px; background: var(--card); border: 1px solid var(--line); line-height: 1.35; }
.wk-sub { display: flex; align-items: baseline; justify-content: space-between; margin: 16px 0 8px; }
.wk-sub h3 { margin: 0; }
.wk-reveal { text-align: center; }
.wk-reveal h2 { margin-right: 0 !important; }
.wk-gift { position: relative; width: 170px; height: 170px; margin: 4px auto 6px; display: grid; place-items: center; }
.wk-gift::before { content: ''; position: absolute; inset: 8px; border-radius: 50%; background: radial-gradient(circle, var(--g) 0%, transparent 68%); animation: wkGlow 2.4s ease-in-out infinite; }
.wk-gift svg.wk-t { position: relative; width: 132px; height: 132px; animation: wkPop .7s cubic-bezier(.2, 1.6, .4, 1) both; }
.wk-gift .wk-rays { position: absolute; inset: 0; animation: wkSpin 14s linear infinite; }
@keyframes wkPop { from { transform: scale(.2) rotate(-20deg); opacity: 0; } to { transform: none; opacity: 1; } }
@keyframes wkGlow { 50% { transform: scale(1.08); opacity: .75; } }
@keyframes wkSpin { to { transform: rotate(360deg); } }
.wk-tag { display: inline-block; padding: 2px 10px; border-radius: 99px; font-weight: 800; font-size: 13px; background: #f3e9ef; color: #6b5674; }
.wk-tag.r { background: #dff2ff; color: #1f6ea0; } .wk-tag.v { background: #fff0c2; color: #8a5a00; } .wk-tag.m { background: #ffe1e8; color: #b03a5c; }
.wk-tag.new { background: #ff8fa8; color: #fff; }
.wk-story { font-size: 17px; line-height: 1.4; margin: 12px 4px; }
.wk-friend { display: inline-flex; align-items: center; gap: 6px; background: #eaf6dc; color: #3f7a2f; border-radius: 99px; padding: 4px 12px; font-weight: 800; }
.wk-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 14px; }
.wk-empty { width: 120px; height: 120px; margin: 0 auto; display: block; }
.wk-leave { animation: wkLeave 1.7s ease-in forwards; }
.wk-leave > g { animation: wkBob .22s ease-in-out infinite alternate; }
@keyframes wkLeave { to { transform: translateX(-340px); } }
@keyframes wkBob { to { transform: translateY(-6px); } }
.wk-sway { transform-box: view-box; animation: wkSway 3.2s ease-in-out infinite; }
@keyframes wkSway { 50% { transform: rotate(4deg); } }
`;

// ---------- stato dell'interfaccia ----------
const st = { ui: null, sel: 'parco', wasOut: null, revealAt: 0, revealId: 0, booted: false, tSel: null, lastHint: '' };
const sheetKind = () => document.getElementById('sheet').dataset.kind;
const sheetOpen = () => !document.getElementById('sheet').hidden;
const seenKey = (ui) => `nido.walk.seen.${ui.me ? ui.me.code : ''}`;
const hhmm = (t) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const treasureSvg = (id, cls = '') => `<svg class="${cls}" viewBox="0 0 60 60" aria-hidden="true">${ART[id] || ''}</svg>`;
const walkOf = (s) => s.walk || { walks: 0, places: {}, treasures: {}, friends: {}, monthly: {}, last: null };
const outOn = (s) => !!(s && s.phase === 'pet' && s.pet && s.pet.away && s.pet.away.kind === 'walk');

// ---------- la mappa ----------
function mapSvg(ui) {
  const s = ui.s, w = walkOf(s);
  const roads = DESTS.map(d => {
    const [x, y] = SPOT[d.id], [hx, hy] = HOME;
    const mx = (x + hx) / 2 + (y < hy ? -18 : 18), my = (y + hy) / 2 + (x < hx ? 14 : -14);
    const p = `M${hx} ${hy} Q${mx} ${my} ${x} ${y}`;
    return `<path d="${p}" stroke="#f6e3c4" stroke-width="12" fill="none" stroke-linecap="round"/><path class="wk-road ${st.sel === d.id ? 'on' : ''}" d="${p}" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="5 4"/>`;
  }).join('');
  const deco = [[30, 130], [118, 34], [214, 112], [316, 126], [120, 240], [236, 262], [22, 268], [318, 270]].map(([x, y], i) =>
    i % 2 ? `<g transform="translate(${x} ${y})"><circle r="7" fill="#9bd38a" stroke="${INK}" stroke-width="1.6"/><circle cx="-2" cy="-2" r="2" fill="#fff" opacity=".4"/></g>` : daisy(x, y, 3)).join('');
  const spots = DESTS.map(d => {
    const [x, y] = SPOT[d.id];
    const lw = d.label.length * 7.6 + 16;
    const lk = ui.lockOf ? ui.lockOf(d.id) : null; // livelli: un posto ancora chiuso
    const lock = lk ? `<g transform="translate(${x} ${y - 6})"><rect x="-28" y="-11" width="56" height="20" rx="10" fill="#8a5cf6" stroke="${INK}" stroke-width="1.6"/>
      <g transform="translate(-21 -6) scale(.85)" fill="#fff"><rect x="1.5" y="6" width="9" height="7" rx="2"/><path d="M3.5 6V4.5a2.5 2.5 0 0 1 5 0V6" fill="none" stroke="#fff" stroke-width="1.6"/></g>
      <text x="5" y="4" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="800" font-size="10.5" fill="#fff">${lk.levelOk ? 'quasi' : `liv. ${lk.level}`}</text></g>` : '';
    return `<g class="wk-spot ${st.sel === d.id ? 'on' : ''}${lk ? ' lv' : ''}" data-wk="dest" data-id="${d.id}" role="button" aria-label="${ui.esc(d.label)}, ${lk ? `in arrivo: ${ui.esc(lk.say)}` : `${d.min} minuti`}">
      <rect x="${x - 44}" y="${y - 40}" width="88" height="82" fill="transparent"/>
      <g class="wk-art" transform="translate(${x - 36} ${y - 38}) scale(.9)">${PLACE[d.id]}</g>${lock}
      <g class="wk-lbl"><rect x="${x - lw / 2}" y="${y + 22}" width="${lw}" height="18" rx="9" fill="#fff" stroke="${INK}" stroke-width="1.6"/>
      <text x="${x}" y="${y + 35}" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-weight="600" font-size="12" fill="${INK}">${ui.esc(d.label)}</text></g>
      ${w.places[d.id] ? `<g transform="translate(${x + 34} ${y - 34})"><circle r="9" fill="#ffc23d" stroke="${INK}" stroke-width="1.6"/><text y="4" text-anchor="middle" font-family="Fredoka,sans-serif" font-weight="700" font-size="11" fill="${INK}">${Math.min(99, w.places[d.id])}</text></g>` : ''}
    </g>`;
  }).join('');
  return `<svg class="wk-map" viewBox="0 0 340 290" role="group" aria-label="Mappa del quartiere">
    <path d="M0 158 Q90 150 172 160 T340 150" stroke="#d9edc6" stroke-width="26" fill="none"/>${deco}${roads}
    <g transform="translate(${HOME[0]} ${HOME[1]})">${HOUSE}</g>
    <text x="${HOME[0]}" y="${HOME[1] + 36}" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-size="11" font-weight="600" fill="#6b5674">casa</text>
    ${spots}
    <g transform="translate(316 26)"><circle r="14" fill="#fff" stroke="${INK}" stroke-width="1.6"/><path d="M0 -10 L4 0 L0 10 L-4 0Z" fill="#ff8fa8" stroke="${INK}" stroke-width="1.2"/><text y="-16" text-anchor="middle" font-family="Fredoka,sans-serif" font-size="9" font-weight="700" fill="${INK}">N</text></g>
  </svg>`;
}

function infoHtml(ui) {
  const s = ui.s, d = DEST[st.sel], w = walkOf(s), esc = ui.esc;
  const lk = ui.lockOf ? ui.lockOf(d.id) : null;
  if (lk) { // livelli: un posto ancora chiuso, e cosa manca
    return `<h3>${esc(d.label)}</h3><p>${esc(d.vibe)}</p><p class="wk-lock">${esc(lk.say)}</p>
      <button type="button" class="btn alt wk-go" data-lv-chip="${d.id}">Come si apre</button>`;
  }
  const here = TREASURES.filter(x => x.at.includes(d.id));
  const got = here.filter(x => w.treasures[x.id]).length;
  const no = canWalk(s, ui.now());
  let month = '';
  if (d.id === 'parco') {
    const m = monthlyFor(s, ui.now());
    month = `<span class="m">Oggetto del mese: ${monthFound(s, ui) ? esc(m.label.toLowerCase()) + ', trovato!' : 'da scoprire'}</span>`;
  }
  return `<h3>${esc(d.label)}</h3><p>${esc(d.vibe)}</p>
    <div class="wk-meta"><span>${d.min} minuti</span><span>Tesori qui: ${got}/${here.length}</span>${w.places[d.id] ? `<span>${w.places[d.id]} ${w.places[d.id] === 1 ? 'visita' : 'visite'}</span>` : ''}${month}</div>
    <button type="button" class="btn wk-go" data-wk="go" ${no ? 'disabled' : ''}>Andiamo ${esc(d.at)}!</button>
    ${no ? `<p class="wk-no">${esc(no.say)}</p>` : ''}`;
}
function monthFound(s, ui) {
  const ym = ui.S.dateKey(ui.now(), s.tz).slice(0, 7);
  const m = walkOf(s).monthly[ym];
  return !!(m && m.found);
}

function openMap(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet') return;
  if (ui.lockGate && ui.lockGate('parco')) return; // livelli: la passeggiata si apre al livello 2 del nido
  const f = foundCount(s);
  ui.openSheet(`<div class="wk-top"><h2>Il quartiere</h2><button type="button" class="wk-pill" data-wk="tesori">${PAW} Tesori ${f.base}/${TREASURES.length}</button></div>
    <div id="wkMap">${mapSvg(ui)}</div><div class="wk-info" id="wkInfo">${infoHtml(ui)}</div>`, 'walk');
}
function selectDest(ui, id) {
  if (!DEST[id]) return;
  st.sel = id;
  ui.sfx.tap();
  const m = document.getElementById('wkMap'), i = document.getElementById('wkInfo');
  if (m) m.innerHTML = mapSvg(ui);
  if (i) i.innerHTML = infoHtml(ui);
}
async function go(ui) {
  const d = DEST[st.sel];
  const btn = document.querySelector('#sheetBody [data-wk="go"]');
  if (btn) btn.disabled = true;
  const r = await ui.act('walk.start', { dest: d.id });
  if (!r) { if (btn) btn.disabled = false; return; }
  if (!r.ok) { ui.closeSheet(); ui.react(r); return; }
  ui.closeSheet();
  ui.sfx.happy();
}

// ---------- la collezione ----------
function openTreasures(ui) {
  const s = ui.s;
  if (!s) return;
  const w = walkOf(s), f = foundCount(s), esc = ui.esc;
  const cell = (x, extra = '') => {
    const tr = w.treasures[x.id];
    return `<button type="button" class="wk-cell ${x.r} ${tr ? '' : 'wk-sil'} ${extra}" data-wk="t" data-id="${x.id}" aria-label="${tr ? esc(x.label) : 'Da scoprire'}">
      ${treasureSvg(x.id)}<small>${tr ? esc(x.label) : '???'}</small>${tr && tr.count > 1 ? `<em>×${tr.count}</em>` : ''}</button>`;
  };
  const cur = monthlyFor(s, ui.now()).id;
  const mi = MONTHLY.map((x, i) => {
    const tr = w.treasures[x.id];
    return `<button type="button" class="wk-cell m ${tr ? '' : 'wk-sil'} ${x.id === cur ? 'now' : ''}" data-wk="t" data-id="${x.id}" aria-label="${tr ? esc(x.label) : 'Da scoprire'}, ${MESI[i]}">
      ${treasureSvg(x.id)}<small>${tr ? esc(x.label) : MESI[i]}</small>${tr && tr.count > 1 ? `<em>×${tr.count}</em>` : ''}</button>`;
  }).join('');
  const intro = w.walks ? '' : '<p class="muted">Ancora nessun tesoro. Portatelo a passeggio: torna sempre con qualcosa in bocca.</p>';
  ui.openSheet(`<div class="wk-top"><h2>I tesori</h2><span class="wk-count">${f.base}/${TREASURES.length}</span></div>${intro}
    <div class="wk-grid">${TREASURES.map(x => cell(x)).join('')}</div>
    <div class="wk-detail" id="wkDetail">${detailText(ui, st.tSel)}</div>
    <div class="wk-sub"><h3>Gli oggetti del mese</h3><span class="wk-count">${f.monthly}/12</span></div>
    <p class="muted" style="margin-top:0">Ogni mese al Parco c'è un oggetto che si trova solo in quel mese. Niente fretta: torna ogni anno.</p>
    <div class="wk-grid">${mi}</div>${friendsHtml(ui)}
    <button type="button" class="btn alt wide" data-wk="map" style="margin-top:16px">Torna alla mappa</button>`, 'walk-t');
}
function detailText(ui, id) {
  const s = ui.s, x = id && TREASURE[id];
  if (!x) return '<span class="muted">Tocca un tesoro per sapere dove l\'avete trovato.</span>';
  const tr = walkOf(s).treasures[id], esc = ui.esc;
  if (!tr) {
    if (x.r === 'm') { const i = MONTHLY.indexOf(x); return `Si trova al Parco solo a ${MESI[i]}.`; }
    const lv = (p) => { const lk = ui.lockOf ? ui.lockOf(p) : null; return lk ? ` (si apre ${lk.levelOk ? 'presto' : `al livello ${lk.level}`})` : ''; };
    const where = x.at.length > 3 ? 'ovunque, se si è fortunati' : x.at.map(p => DEST[p].label.toLowerCase() + lv(p)).join(' o ');
    return `Ancora da scoprire. ${RAR.badge(rarityOf(x))} ${x.r === 'c' ? 'Facile da trovare' : x.r === 'u' ? 'Non difficile' : x.r === 'r' ? 'Un po\' raro' : x.r === 'v' ? 'Rarissimo' : 'Leggendario: uno su duecento e più'}: ${esc(where)}.`;
  }
  const d = new Date(tr.firstAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  const who = tr.by && ui.s.players[tr.by] ? `, a passeggio con ${esc(ui.player(tr.by).name)}` : '';
  return `<b>${esc(x.label)}</b> ${x.r === 'm' ? `<span class="wk-tag m">${RARITY.m}</span>` : RAR.badge(rarityOf(x))}<br>Trovato la prima volta il ${d}${tr.dest && DEST[tr.dest] ? ` ${DEST[tr.dest].at}` : ''}${who}.${tr.count > 1 ? ` Ne ha già ${tr.count}.` : ''}`;
}
function friendsHtml(ui) {
  const fr = walkOf(ui.s).friends, ids = Object.keys(fr).filter(id => FRIEND[id]);
  if (!ids.length) return '';
  return `<div class="wk-sub"><h3>Gli amici del quartiere</h3><span class="wk-count">${ids.length}</span></div>
    <p style="margin:0;display:flex;flex-wrap:wrap;gap:6px">${ids.map(id => `<span class="wk-friend">${PAW}${ui.esc(FRIEND[id].name)}${fr[id].times > 1 ? ` ×${fr[id].times}` : ''} ${RAR.badge(friendRarity(id), { hideCommon: true })}</span>`).join('')}</p>`;
}

// ---------- il regalo al ritorno ----------
function rays(c) {
  return `<svg class="wk-rays" viewBox="-85 -85 170 170" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<path d="M0 0 L-7 -84 L7 -84Z" fill="${c}" opacity=".22" transform="rotate(${i * 30})"/>`).join('')}</svg>`;
}
function openReveal(ui, last) {
  const s = ui.s, esc = ui.esc, p = s.pet;
  if (!last || !p) return;
  st.revealId = last.id;
  ui.store.set(seenKey(ui), last.id);
  const d = DEST[last.dest] || DESTS[0];
  const x = last.treasure && TREASURE[last.treasure];
  const head = x
    ? `<div class="wk-gift" style="--g:${RCOL[x.r]}">${x.r !== 'c' && x.r !== 'u' ? rays(RCOL[x.r]) : ''}${treasureSvg(x.id, 'wk-t')}</div>
       <h3 style="margin:0 0 4px;font-family:Fredoka,Nunito,sans-serif;font-size:22px">${esc(x.label)}</h3>
       <p style="margin:0">${x.r === 'm' ? `<span class="wk-tag m">${RARITY.m}</span>` : RAR.badge(rarityOf(x))} ${last.isNew ? '<span class="wk-tag new">Nuovo nella collezione!</span>' : ''}</p>`
    : `<svg class="wk-empty" viewBox="0 0 60 60" aria-hidden="true"><path d="M14 22 H46 L42 50 H18Z" fill="#fff3d6" ${K}/><path d="M20 22 Q30 32 40 22" ${K1}/><path d="M24 14 l2 4 M36 14 l-2 4 M30 11 v5" ${K1} opacity=".4"/></svg>
       <p class="muted" style="margin:0">Questa volta niente tesoro: è rientrato troppo presto.</p>`;
  const friend = last.friend && FRIEND[last.friend]
    ? `<p><span class="wk-friend">${PAW}${last.newFriend ? (friendRarity(last.friend) === RAR.LEGENDARY ? 'Nuova amica leggendaria' : 'Nuovo amico') : 'Amico'}: ${esc(FRIEND[last.friend].name)}</span> ${RAR.badge(friendRarity(last.friend), { hideCommon: true })}</p>` : '';
  const fd = last.find && (last.find.kind === 'casa' ? HOME_ITEMS : WARD_ITEMS)[last.find.id];
  const found = fd ? `<p><span class="wk-find">${RAR.badge(RAR.ofItem(fd))} Ha trovato per strada ${esc(fd.un)}! È già ${last.find.kind === 'casa' ? 'in casa' : 'nell\'armadio'}.</span></p>` : '';
  const coins = last.coins ? `<p style="font-weight:800;color:#8a5a3c;display:flex;align-items:center;justify-content:center;gap:4px"><svg viewBox="0 0 20 22" width="16" height="18" aria-hidden="true">${ui.A.acornMarkup}</svg>+${last.coins} ${last.coins === 1 ? 'zampetta' : 'zampette'}</p>` : '';
  const who = last.by && s.players[last.by] ? (last.by === ui.me.pid ? 'con te' : `con ${esc(ui.player(last.by).name)}`) : '';
  ui.openSheet(`<div class="wk-reveal"><h2>${esc(p.name)} è tornato!</h2>
    <p class="muted" style="margin:-6px 0 4px">${esc(d.label)}${who ? `, ${who}` : ''}, alle ${hhmm(last.at)}</p>
    ${head}<p class="wk-story">${esc(last.story)}</p>${friend}${found}${coins}
    <div class="wk-btns"><button type="button" class="btn alt" data-wk="tesori">I tesori</button><button type="button" class="btn" data-wk="close">Che bello!</button></div></div>`, 'walk-r');
  if ((x && x.r !== 'c' && x.r !== 'u') || fd) { ui.sfx.love(); } else ui.sfx.happy();
}

// ---------- richiamarlo ----------
function callBack(ui) {
  const s = ui.s;
  if (!outOn(s)) return;
  const a = s.pet.away, q = (ui.now() - a.from) / Math.max(1, a.until - a.from);
  const d = DEST[a.dest] || DESTS[0];
  const doIt = async () => { ui.closeSheet(); const r = await ui.act('walk.call', {}); if (r && !r.ok) ui.react(r); };
  if (q >= 0.5) { doIt(); return; }
  ui.openSheet(`<h2>Lo richiami adesso?</h2><p>È uscito da poco: se torna ora non fa in tempo a trovare un tesoro ${ui.esc(d.at)}. Manca ancora ${Math.max(1, Math.ceil((a.until - ui.now()) / 60e3))} min.</p>
    <div class="wk-btns"><button type="button" class="btn alt" data-wk="close">Lascialo giocare</button><button type="button" class="btn" data-wk="call">Richiamalo</button></div>`, 'walk-c');
  st.confirmCall = doIt;
}

// ---------- in scena ----------
function leaveFx(ui) {
  const s = ui.s, p = s && s.pet;
  if (!p) return;
  const t = ui.now(), k = ui.petScale(t), x = ui.view.x, y = ui.FLOOR;
  ui.fxAdd(`<g transform="translate(${x.toFixed(1)} ${y})"><g class="wk-leave"><g><g transform="translate(${(-60 * k).toFixed(1)} ${(-110 * k).toFixed(1)}) scale(${k.toFixed(3)})">${ui.A.petMarkup(p.species, 'happy', { clean: p.clean, form: p.form, age: ui.petAge })}</g></g></g></g>`, ui.G.fx, 1750);
}
function comeIn(ui) {
  const v = ui.view;
  v.x = -60;
  ui.walkTo(150, 150, () => {
    ui.setAnim('happy', 1600);
    ui.hearts(2);
    st.revealAt = performance.now() + 500;
  });
  st.revealAt = performance.now() + 6000; // se l'arrivo si interrompe, il foglio arriva lo stesso
}

function drawHook(ui) {
  const s = ui.s;
  if (!s || s.phase !== 'pet' || !s.pet) return '';
  const out = outOn(s);
  const plaque = `<rect x="14" y="296" width="24" height="9" rx="4" fill="#c98a4a" ${K}/><circle cx="19" cy="300.5" r="1.3" fill="${INK}"/><circle cx="33" cy="300.5" r="1.3" fill="${INK}"/><path d="M26 305 V311 Q26 316 30 315" fill="none" stroke="${INK}" stroke-width="4.4" stroke-linecap="round"/><path d="M26 305 V311 Q26 316 30 315" fill="none" stroke="#ffc23d" stroke-width="2" stroke-linecap="round"/>`;
  if (!out) {
    // il guinzaglio appeso, con il collare in fondo
    return `<g class="wk-hook" aria-hidden="true">${plaque}<g class="wk-sway" style="transform-origin:26px 312px">${line('M26 312 C18 330 34 346 24 366 C20 374 30 380 30 372', '#ff8fa8', 3)}<ellipse cx="28" cy="378" rx="8" ry="5" fill="none" stroke="${INK}" stroke-width="5.4"/><ellipse cx="28" cy="378" rx="8" ry="5" fill="none" stroke="#ff8fa8" stroke-width="2.6"/><circle cx="28" cy="384" r="2.6" fill="#ffc23d" stroke="${INK}" stroke-width="1.4"/></g></g>`;
  }
  // gancio vuoto e un cartellino: "a spasso!"
  return `<g class="wk-hook" aria-hidden="true">${plaque}<g class="wk-sway" style="transform-origin:26px 312px"><path d="M26 312 L18 326 M26 312 L34 326" stroke="${INK}" stroke-width="1.4"/><rect x="8" y="324" width="36" height="22" rx="5" fill="#fff6f8" ${K}/><text x="26" y="339" text-anchor="middle" font-family="Fredoka,Nunito,sans-serif" font-size="9.5" font-weight="700" fill="${INK}">a spasso!</text></g><g fill="${INK}" opacity=".16">${[[48, 488], [32, 480], [16, 490]].map(([px, py]) => `<g transform="translate(${px} ${py}) scale(.6)"><ellipse cx="0" cy="3" rx="5" ry="4"/><circle cx="-5" cy="-3" r="2"/><circle cx="-1.8" cy="-6" r="2"/><circle cx="1.8" cy="-6" r="2"/><circle cx="5" cy="-3" r="2"/></g>`).join('')}</g></g>`;
}

function frame(ui) {
  const s = ui.s;
  if (!s || !s.pet || s.phase !== 'pet') { st.wasOut = null; return; }
  const out = outOn(s);
  if (st.wasOut === null) {
    st.wasOut = out;
    // Tornato mentre l'app era chiusa: il regalo si vede alla prossima apertura.
    const last = s.walk && s.walk.last, seen = ui.store.get(seenKey(ui)) || 0;
    if (!out && last && last.id > seen && ui.now() - last.at < 18 * 36e5) st.revealAt = performance.now() + 2600;
    else if (last && last.id > seen) ui.store.set(seenKey(ui), last.id);
    return;
  }
  if (out && !st.wasOut) leaveFx(ui);
  if (!out && st.wasOut && !s.pet.away) comeIn(ui);
  st.wasOut = out;
  if (st.revealAt && performance.now() > st.revealAt) {
    const last = s.walk && s.walk.last;
    if (!last || out) { st.revealAt = 0; return; }
    if (sheetOpen() && !/^walk/.test(sheetKind() || '')) return; // aspetta che chiudiate l'altro foglio
    st.revealAt = 0;
    if (last.id !== st.revealId) openReveal(ui, last);
  }
}

function onClick(e) {
  const ui = st.ui, el = e.target.closest && e.target.closest('[data-wk]');
  if (!ui || !el || !document.getElementById('sheet').contains(el)) return;
  const what = el.dataset.wk;
  if (what === 'dest') selectDest(ui, el.dataset.id);
  else if (what === 'go') go(ui);
  else if (what === 'tesori') { ui.sfx.tap(); openTreasures(ui); }
  else if (what === 'map') { ui.sfx.tap(); if (ui.s && ui.s.pet && !ui.s.pet.away) openMap(ui); else ui.closeSheet(); }
  else if (what === 'close') ui.closeSheet();
  else if (what === 'call') { if (st.confirmCall) st.confirmCall(); st.confirmCall = null; }
  else if (what === 't') {
    st.tSel = el.dataset.id;
    document.querySelectorAll('#sheetBody .wk-cell.sel').forEach(c => c.classList.remove('sel'));
    el.classList.add('sel');
    const dt = document.getElementById('wkDetail');
    if (dt) dt.innerHTML = detailText(ui, st.tSel);
    ui.sfx.tap();
  }
}

export default {
  id: 'walk',
  awayKinds: ['walk'],
  games: [{
    id: 'walk', label: 'Passeggiata', icon: ICON,
    desc: 'Portalo a spasso nel quartiere: torna con un tesoro da collezionare.',
    start(ui) { openMap(ui); },
  }],
  install(ui) {
    st.ui = ui;
    // apre la mappa su una meta (la festa di sblocco, js/ui/levels.js)
    ui.openWalk = (dest) => { if (dest && DEST[dest]) st.sel = dest; openMap(ui); };
    const el = document.createElement('style');
    el.id = 'wk-style';
    el.textContent = CSS;
    document.head.appendChild(el);
    document.addEventListener('click', onClick);
  },
  onEvent(ev, ui, mine) {
    const s = ui.s;
    if (mine || !ev.result || !ev.result.ok || !s || !s.pet) return;
    if (ev.type === 'walk.start') {
      const d = DEST[ev.result.dest];
      ui.toastBy(ev.by, `ha portato ${s.pet.name} ${d ? d.at : 'a passeggio'}`);
    } else if (ev.type === 'walk.call') ui.toastBy(ev.by, `ha richiamato ${s.pet.name} a casa`);
  },
  awayHint(ui) {
    const s = ui.s, a = s.pet.away, d = DEST[a.dest] || DESTS[0];
    const left = Math.max(0, Math.ceil((a.until - ui.now()) / 60e3));
    const at = d.at.charAt(0).toUpperCase() + d.at.slice(1);
    return `${at}, torna alle ${hhmm(a.until)}${left > 0 ? ` (tra ${left} min)` : ''}`;
  },
  awayButton(ui) { return outOn(ui.s) ? { label: 'Richiamalo', run: callBack } : null; },
  // spostato verso l'interno: sui telefoni stretti il bordo sinistro della scena è tagliato
  drawItems: (ui) => { const m = drawHook(ui); return m ? `<g transform="translate(52 0)">${m}</g>` : ""; },
  frame,
  diary(ui) {
    const s = ui.s;
    if (!s || !s.pet) return '';
    const w = walkOf(s), f = foundCount(s), esc = ui.esc;
    const fav = Object.entries(w.places).sort((a, b) => b[1] - a[1])[0];
    const friends = Object.keys(w.friends).filter(id => FRIEND[id]).map(id => FRIEND[id].name);
    const txt = w.walks
      ? `${w.walks} ${w.walks === 1 ? 'passeggiata' : 'passeggiate'}${fav && DEST[fav[0]] ? `, il posto del cuore: ${esc(DEST[fav[0]].label.toLowerCase())}` : ''}.${friends.length ? ` Amici del quartiere: ${esc(friends.join(', '))}.` : ''}`
      : `${esc(s.pet.name)} non è ancora uscito. Da Gioca → Passeggiata scegliete una meta sulla mappa.`;
    return `<h3>Le passeggiate</h3><p class="muted">${txt}</p><button type="button" class="btn alt" data-wk="tesori">${PAW} I tesori ${f.base}/${TREASURES.length}${f.monthly ? ` · del mese ${f.monthly}/12` : ''}</button>`;
  },
};
