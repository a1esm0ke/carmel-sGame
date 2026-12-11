// Genera le icone PNG dell'app (iOS vuole PNG, non SVG) senza librerie esterne.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

// forme in coordinate 0..120 (come il cucciolo del gioco), dipinte in ordine
const shapes = [
  ['rect', '#ff8fa8'],
  ['ellipse', '#ff7a98', 60, 112, 40, 8],
  ['capsule', '#e0832f', 48, 40, 32, 14, 3],
  ['capsule', '#e0832f', 72, 40, 88, 14, 3],
  ['ellipse', '#ffe1e8', 32, 13, 7, 7],
  ['ellipse', '#ffe1e8', 88, 13, 7, 7],
  ['ellipse', '#ffc062', 60, 74, 44, 38],
  ['ellipse', '#fff2d2', 60, 88, 26, 18],
  ['ellipse', '#2b1838', 45, 68, 6, 8],
  ['ellipse', '#2b1838', 75, 68, 6, 8],
  ['ellipse', '#ffffff', 47, 65, 2.4, 2.4],
  ['ellipse', '#ffffff', 77, 65, 2.4, 2.4],
  ['ellipse', '#ff8fa8', 33, 80, 7, 4.5],
  ['ellipse', '#ff8fa8', 87, 80, 7, 4.5],
  ['capsule', '#2b1838', 55, 80, 60, 83, 1.6],
  ['capsule', '#2b1838', 60, 83, 65, 80, 1.6],
];

function inside(sh, x, y) {
  const [kind, , a, b, c, d, e] = sh;
  if (kind === 'rect') return true;
  if (kind === 'ellipse') return ((x - a) / c) ** 2 + ((y - b) / d) ** 2 <= 1;
  // capsula: segmento spesso
  const dx = c - a, dy = d - b;
  const t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (a + t * dx), y - (b + t * dy)) <= e;
}

function render(size) {
  const SS = 4, scale = 120 / size, pad = 0.08; // piccolo margine intorno al cucciolo
  const buf = Buffer.alloc(size * (size * 3 + 1));
  const cols = shapes.map(s => hex(s[1]));
  for (let py = 0; py < size; py++) {
    buf[py * (size * 3 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const u = (px + (sx + 0.5) / SS) * scale, v = (py + (sy + 0.5) / SS) * scale;
        const x = (u - 60) / (1 - pad * 2) + 60, y = (v - 60) / (1 - pad * 2) + 62;
        let col = cols[0];
        for (let i = 1; i < shapes.length; i++) if (inside(shapes[i], x, y)) col = cols[i];
        r += col[0]; g += col[1]; b += col[2];
      }
      const o = py * (size * 3 + 1) + 1 + px * 3, n = SS * SS;
      buf[o] = r / n; buf[o + 1] = g / n; buf[o + 2] = b / n;
    }
  }
  return png(size, size, buf);
}

function crc32(bytes) {
  let c, crc = 0xffffffff;
  for (const byte of bytes) {
    c = (crc ^ byte) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

const out = new URL('../icons/', import.meta.url);
mkdirSync(out, { recursive: true });
for (const size of [180, 192, 512]) {
  writeFileSync(new URL(`icon-${size}.png`, out), render(size));
  console.log(`icons/icon-${size}.png`);
}
