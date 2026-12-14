// Draws the app icon and writes it to public/ as SVG and PNG (no dependencies).
// Run with: node scripts/make-icons.mjs
// The design is a cream house with a red roof and a golden door on the app's purple background.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

const BG_TOP = [0x3a, 0x2d, 0x4d];
const BG_BOTTOM = [0x17, 0x14, 0x1f];
const CREAM = [0xf5, 0xec, 0xd7];
const ROOF = [0xdc, 0x26, 0x26];
const GOLD = [0xfb, 0xbf, 0x24];
const DARK = [0x17, 0x14, 0x1f];

// Shapes in a 0..100 box. `scale` shrinks them toward the center (maskable icons need a safe zone).
function shapes(scale) {
  const s = (p) => p.map(([x, y]) => [50 + (x - 50) * scale, 50 + (y - 50) * scale]);
  const r = ([x, y, w, h]) =>
    s([
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]);
  return [
    { color: ROOF, poly: r([62, 26, 7, 20]) }, // chimney, behind the roof
    { color: CREAM, poly: r([26, 46, 48, 32]) }, // walls
    {
      color: ROOF,
      poly: s([
        [18, 50],
        [50, 20],
        [82, 50],
        [74, 50],
        [50, 28],
        [26, 50],
      ]),
    }, // roof band
    {
      color: ROOF,
      poly: s([
        [26, 50],
        [50, 28],
        [74, 50],
      ]),
    }, // roof
    { color: GOLD, poly: r([43, 58, 14, 20]) }, // door
    { color: DARK, poly: r([30, 54, 9, 9]) }, // left window
    { color: DARK, poly: r([61, 54, 9, 9]) }, // right window
    { color: GOLD, poly: r([20, 78, 60, 4]) }, // street
  ];
}

function inside(poly, x, y) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

function inRoundedSquare(x, y, radius) {
  const cx = Math.min(Math.max(x, radius), 100 - radius);
  const cy = Math.min(Math.max(y, radius), 100 - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

/** Returns RGBA pixels. `full` fills the whole square (maskable / Apple); otherwise rounded corners. */
function render(size, { scale, full }) {
  const parts = shapes(scale);
  const px = Buffer.alloc(size * size * 4);
  const SS = 4; // supersampling per axis
  for (let py = 0; py < size; py++) {
    for (let pxx = 0; pxx < size; pxx++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = ((pxx + (sx + 0.5) / SS) / size) * 100;
          const y = ((py + (sy + 0.5) / SS) / size) * 100;
          if (!full && !inRoundedSquare(x, y, 22)) continue;
          const t = y / 100;
          let c = BG_TOP.map((v, i) => v + (BG_BOTTOM[i] - v) * t);
          for (const part of parts) if (inside(part.poly, x, y)) c = part.color;
          r += c[0];
          g += c[1];
          b += c[2];
          a += 255;
        }
      }
      const n = SS * SS;
      const o = (py * size + pxx) * 4;
      const cover = a / 255;
      px[o] = cover ? Math.round(r / cover) : 0;
      px[o + 1] = cover ? Math.round(g / cover) : 0;
      px[o + 2] = cover ? Math.round(b / cover) : 0;
      px[o + 3] = Math.round(a / n);
    }
  }
  return px;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svg() {
  const hex = (c) => `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  const body = shapes(1)
    .map((p) => `<path fill="${hex(p.color)}" d="M${p.poly.map(([x, y]) => `${x} ${y}`).join('L')}Z"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="${hex(BG_TOP)}"/><stop offset="1" stop-color="${hex(BG_BOTTOM)}"/></linearGradient></defs><rect width="100" height="100" rx="22" fill="url(#g)"/>${body}</svg>\n`;
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'icon.svg'), svg());
const files = [
  ['icon-192.png', 192, { scale: 1, full: false }],
  ['icon-512.png', 512, { scale: 1, full: false }],
  ['icon-maskable-512.png', 512, { scale: 0.78, full: true }],
  ['apple-touch-icon.png', 180, { scale: 0.9, full: true }],
];
for (const [name, size, opts] of files) {
  writeFileSync(join(OUT, name), png(size, render(size, opts)));
  console.log(`wrote public/${name}`);
}
