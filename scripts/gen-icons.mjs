// Generates the PWA PNG icons from pure maths (no image dependency).
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
function crc32(buf) {
  let c = -1;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size) {
  const w = size;
  const h = size;
  const px = Buffer.alloc(w * h * 4);
  const put = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
    px[i + 3] = a;
  };
  const mix = (x, y, r, g, b, a) => {
    const i = (y * w + x) * 4;
    const t = a;
    px[i] = Math.round(px[i] * (1 - t) + r * t);
    px[i + 1] = Math.round(px[i + 1] * (1 - t) + g * t);
    px[i + 2] = Math.round(px[i + 2] * (1 - t) + b * t);
    px[i + 3] = 255;
  };
  // Background: dark teal gradient plus fine noise and vignette.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (x - w / 2) / (w / 2);
      const dy = (y - h / 2) / (h / 2);
      const d = Math.min(1, Math.hypot(dx, dy));
      const n = (Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const base = 26 - d * 18;
      put(x, y, Math.max(3, base * 0.45 + n * 3), Math.max(5, base * 0.7 + n * 3), Math.max(7, base + n * 4), 255);
    }
  }
  // Concentric rings.
  for (const ring of [
    { r: w * 0.383, a: 0.16, t: Math.max(2, w * 0.008) },
    { r: w * 0.293, a: 0.08, t: Math.max(1, w * 0.004) },
  ]) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dist = Math.hypot(x - w / 2, y - h / 2);
        if (Math.abs(dist - ring.r) < ring.t) mix(x, y, 224, 173, 104, ring.a);
      }
    }
  }
  // Voice waveform.
  const yc = h * 0.52;
  const x0 = w * 0.21;
  const x1 = w * 0.79;
  const thickness = Math.max(4, w * 0.028);
  for (let x = Math.floor(x0); x < x1; x++) {
    const t = (x - x0) / (x1 - x0);
    const envelope = Math.sin(Math.PI * t) ** 0.55;
    const wobble =
      Math.sin(t * 26) * 0.42 + Math.sin(t * 61 + 1.3) * 0.2 + Math.sin(t * 9 + 0.4) * 0.28;
    const y = yc + wobble * h * 0.115 * envelope;
    for (let dy = -thickness; dy <= thickness; dy++) {
      const edge = 1 - Math.abs(dy) / (thickness + 1);
      // Amber core with a soft glow.
      mix(Math.round(x), Math.round(y + dy), 240, 192, 122, 0.9 * edge);
      mix(Math.round(x), Math.round(y + dy * 2.4), 224, 160, 82, 0.2 * edge);
    }
  }
  // The red line lamp.
  const lx = w * 0.742;
  const ly = h * 0.289;
  const lr = w * 0.03;
  for (let y = Math.floor(ly - lr); y <= ly + lr; y++) {
    for (let x = Math.floor(lx - lr); x <= lx + lr; x++) {
      const d = Math.hypot(x - lx, y - ly);
      if (d < lr) mix(x, y, 179, 73, 63, 0.92 * (1 - (d / lr) ** 2));
      else if (d < lr * 1.8) mix(x, y, 179, 73, 63, 0.12 * (1 - (d - lr) / (lr * 0.8)));
    }
  }
  // TLC wordmark: tiny 5x7 pixel font, scaled up, to stay dependency-free.
  const glyphs = {
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  };
  const scale = Math.max(1, Math.round(w / 128));
  const letterW = 5 * scale;
  const gap = 4 * scale;
  const wordW = letterW * 3 + gap * 2;
  let gx = Math.round((w - wordW) / 2);
  const gy = Math.round(h * 0.735);
  for (const ch of 'TLC') {
    const rows = glyphs[ch];
    for (let ry = 0; ry < rows.length; ry++) {
      for (let rx = 0; rx < 5; rx++) {
        if (rows[ry][rx] !== '1') continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            mix(gx + rx * scale + sx, gy + ry * scale + sy, 201, 180, 140, 0.8);
          }
        }
      }
    }
    gx += letterW + gap;
  }
  // Pure white border pixels are not needed; the icon is full bleed and maskable.
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-180.png', png(180));
writeFileSync('public/icons/icon-192.png', png(192));
writeFileSync('public/icons/icon-512.png', png(512));
// v4.6 — dedicated maskable icon (same full-bleed artwork, declared maskable in manifest.json).
writeFileSync('public/icons/icon-maskable-512.png', png(512));
console.log('icons written');
