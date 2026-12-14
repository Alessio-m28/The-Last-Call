import Phaser from 'phaser';

/**
 * Cinematic semi-realistic art, generated at boot.
 * Everything is drawn at 3× the old pixel-art resolution with soft shapes,
 * gradients and cast shadows. No external art assets.
 */

/** World pixels per tile. The room grid still uses 26 × 15 tiles. */
export const TILE = 48;
/** Art is drawn in a 16-unit design space, mapped to 48 world pixels. */
const S = TILE / 16;

type Ctx = CanvasRenderingContext2D;

function canvas(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, Math.ceil(w * S), Math.ceil(h * S));
  if (!tex) return;
  const c = tex.getContext();
  c.imageSmoothingEnabled = true;
  c.save();
  c.scale(S, S);
  draw(c);
  c.restore();
  tex.refresh();
}

// ── drawing helpers (design units: 1 unit = 3 world pixels) ─────────────────

function rrPath(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.lineTo(x + w - rad, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rad);
  c.lineTo(x + w, y + h - rad);
  c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  c.lineTo(x + rad, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rad);
  c.lineTo(x, y + rad);
  c.quadraticCurveTo(x, y, x + rad, y);
  c.closePath();
}

function fillRR(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient): void {
  rrPath(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function strokeRR(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string, width = 0.4): void {
  rrPath(c, x, y, w, h, r);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}

function lin(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function rad(c: Ctx, x: number, y: number, r0: number, r1: number, stops: [number, string][]): CanvasGradient {
  const g = c.createRadialGradient(x, y, r0, x, y, r1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

function ell(c: Ctx, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
}

function shadow(c: Ctx, x: number, y: number, rx: number, ry: number, alpha = 0.35): void {
  ell(c, x, y, rx, ry, rad(c, x, y, 0, rx, [
    [0, `rgba(0,0,0,${alpha})`],
    [0.7, `rgba(0,0,0,${alpha * 0.65})`],
    [1, 'rgba(0,0,0,0)'],
  ]));
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function hexRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** amt > 0 lightens toward white, amt < 0 darkens toward black. */
function shade(hex: string, amt: number): string {
  const [r, g, b] = hexRgb(hex);
  const t = amt < 0 ? 0 : 255;
  const p = Math.abs(amt);
  const ch = (v: number) => Math.round(v + (t - v) * p);
  return `rgb(${ch(r)},${ch(g)},${ch(b)})`;
}

function rgba(hex: string, a: number): string {
  const [r, g, b] = hexRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function specks(c: Ctx, seed: number, w: number, h: number, n: number, colors: string[], alpha = 0.3): void {
  const r = rng(seed);
  c.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    c.fillStyle = colors[Math.floor(r() * colors.length)];
    c.fillRect(r() * w, r() * h, 0.35 + r() * 0.5, 0.35 + r() * 0.5);
  }
  c.globalAlpha = 1;
}

function vignette(c: Ctx, w: number, h: number, strength = 0.4): void {
  const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, Math.max(w, h) * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

// ── floors ──────────────────────────────────────────────────────────────────

function floorCarpet(c: Ctx, seed: number, w = 64, h = 64): void {
  c.fillStyle = lin(c, 0, 0, 0, h, [
    [0, '#2a3a3d'],
    [0.55, '#243134'],
    [1, '#1c282b'],
  ]);
  c.fillRect(0, 0, w, h);
  const r = rng(seed);
  // Woven fibres.
  c.globalAlpha = 0.16;
  for (let i = 0; i < 700; i++) {
    const x = r() * w;
    const y = r() * h;
    c.strokeStyle = r() > 0.5 ? '#26363a' : '#0b1214';
    c.lineWidth = 0.25;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() > 0.5 ? 1.2 : -1.2), y + 0.5 + r());
    c.stroke();
  }
  c.globalAlpha = 1;
  // Carpet tile seams.
  c.strokeStyle = 'rgba(0,0,0,0.22)';
  c.lineWidth = 0.5;
  for (let x = 16; x < w; x += 16) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  for (let y = 16; y < h; y += 16) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
  }
  c.fillStyle = rad(c, w * 0.3, h * 0.2, 2, w * 0.8, [
    [0, 'rgba(150,180,175,0.05)'],
    [1, 'rgba(0,0,0,0.12)'],
  ]);
  c.fillRect(0, 0, w, h);
}

function floorTile(c: Ctx, seed: number, w = 64, h = 64): void {
  c.fillStyle = '#2a3538';
  c.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let y = 0; y < h; y += 8) {
    for (let x = 0; x < w; x += 8) {
      fillRR(c, x + 0.45, y + 0.45, 7.1, 7.1, 0.25, lin(c, x, y, x + 8, y + 8, [
        [0, r() > 0.5 ? '#46545a' : '#414e52'],
        [0.55, '#3a4749'],
        [1, '#303c3f'],
      ]));
      c.strokeStyle = 'rgba(180,205,200,0.055)';
      c.lineWidth = 0.22;
      c.beginPath();
      c.moveTo(x + 0.7, y + 0.7);
      c.lineTo(x + 7.3, y + 0.7);
      c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.28)';
      c.beginPath();
      c.moveTo(x + 0.7, y + 7.3);
      c.lineTo(x + 7.3, y + 7.3);
      c.stroke();
      if (r() > 0.7) specks(c, Math.floor(r() * 999), 8, 8, 4, ['#334043', '#182124'], 0.25);
    }
  }
  // Wet sheen from the ceiling lights.
  c.fillStyle = lin(c, 0, 0, w, h, [
    [0, 'rgba(200,225,218,0.05)'],
    [0.45, 'rgba(200,225,218,0.0)'],
    [0.55, 'rgba(200,225,218,0.035)'],
    [1, 'rgba(200,225,218,0)'],
  ]);
  c.fillRect(0, 0, w, h);
}

function floorConcrete(c: Ctx, seed: number, w = 64, h = 64): void {
  c.fillStyle = lin(c, 0, 0, 0, h, [
    [0, '#303c3f'],
    [1, '#263134'],
  ]);
  c.fillRect(0, 0, w, h);
  const r = rng(seed);
  // Mottled stains.
  for (let i = 0; i < 22; i++) {
    const x = r() * w;
    const y = r() * h;
    const rr = 3 + r() * 12;
    c.fillStyle = rad(c, x, y, 0, rr, [
      [0, r() > 0.5 ? 'rgba(50,64,66,0.16)' : 'rgba(6,10,11,0.22)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  // Expansion joints.
  c.strokeStyle = 'rgba(0,0,0,0.28)';
  c.lineWidth = 0.6;
  for (let x = 32; x < w; x += 32) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  // Hairline cracks.
  c.strokeStyle = 'rgba(5,9,10,0.5)';
  c.lineWidth = 0.3;
  for (let i = 0; i < 3; i++) {
    let x = r() * w;
    let y = r() * h;
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 10;
      y += r() * 5;
      c.lineTo(x, y);
    }
    c.stroke();
  }
  specks(c, seed + 3, w, h, 260, ['#263134', '#111a1c', '#2c383a'], 0.35);
  c.fillStyle = rad(c, w * 0.7, h * 0.4, 4, w * 0.7, [
    [0, 'rgba(0,0,0,0.16)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  c.fillRect(0, 0, w, h);
}

function floorWood(c: Ctx, seed: number, w = 64, h = 64): void {
  const r = rng(seed);
  c.fillStyle = '#3a3028';
  c.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 8) {
    c.fillStyle = lin(c, 0, y, 0, y + 8, [
      [0, r() > 0.5 ? '#2c241d' : '#29211b'],
      [0.5, '#231c17'],
      [1, '#1b1511'],
    ]);
    c.fillRect(0, y, w, 7.5);
    // Grain.
    c.globalAlpha = 0.22;
    for (let i = 0; i < 5; i++) {
      const gy = y + 0.8 + r() * 6;
      c.strokeStyle = r() > 0.5 ? '#3a2f25' : '#16110e';
      c.lineWidth = 0.28;
      c.beginPath();
      c.moveTo(0, gy);
      c.bezierCurveTo(w * 0.3, gy + (r() - 0.5) * 1.6, w * 0.6, gy + (r() - 0.5) * 1.6, w, gy);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.strokeStyle = 'rgba(0,0,0,0.45)';
    c.lineWidth = 0.4;
    c.beginPath();
    c.moveTo(0, y + 7.7);
    c.lineTo(w, y + 7.7);
    c.stroke();
    // Plank ends.
    c.strokeStyle = 'rgba(0,0,0,0.4)';
    const ex = (Math.floor(r() * 3) / 3) * w + 8;
    c.beginPath();
    c.moveTo(ex, y);
    c.lineTo(ex, y + 7.5);
    c.stroke();
  }
  c.fillStyle = lin(c, 0, 0, w, h, [
    [0, 'rgba(224,172,105,0.05)'],
    [0.5, 'rgba(0,0,0,0)'],
    [1, 'rgba(0,0,0,0.18)'],
  ]);
  c.fillRect(0, 0, w, h);
}

// ── walls & windows ─────────────────────────────────────────────────────────

function wallPanel(c: Ctx, seed: number, night: number): void {
  const w = 64;
  const h = 48;
  const r = rng(seed);
  c.fillStyle = lin(c, 0, 0, 0, h, [
    [0, '#3a4749'],
    [0.3, '#344043'],
    [0.72, '#2e3a3d'],
    [1, '#263235'],
  ]);
  c.fillRect(0, 0, w, h);
  // Wide painted panels.
  for (let x = 0; x < w; x += 32) {
    c.strokeStyle = 'rgba(0,0,0,0.32)';
    c.lineWidth = 0.45;
    c.beginPath();
    c.moveTo(x, 3);
    c.lineTo(x, 27);
    c.stroke();
    c.strokeStyle = 'rgba(150,180,175,0.05)';
    c.beginPath();
    c.moveTo(x + 0.7, 3);
    c.lineTo(x + 0.7, 27);
    c.stroke();
  }
  // Crown moulding.
  c.fillStyle = lin(c, 0, 0, 0, 3, [
    [0, '#334043'],
    [1, '#1d282b'],
  ]);
  c.fillRect(0, 0, w, 3);
  c.fillStyle = 'rgba(170,200,195,0.12)';
  c.fillRect(0, 0, w, 0.5);
  c.fillStyle = '#0a1012';
  c.fillRect(0, 3, w, 0.6);
  c.fillStyle = lin(c, 0, 3.6, 0, 9, [
    [0, 'rgba(0,0,0,0.28)'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  c.fillRect(0, 3.6, w, 6);
  // Chair rail and darker wainscot.
  c.fillStyle = lin(c, 0, 26, 0, 28, [
    [0, '#3a4749'],
    [0.5, '#2a3538'],
    [1, '#151f21'],
  ]);
  c.fillRect(0, 26, w, 2);
  c.fillStyle = 'rgba(180,205,200,0.1)';
  c.fillRect(0, 26, w, 0.4);
  c.fillStyle = lin(c, 0, 28, 0, 42, [
    [0, '#2e3a3d'],
    [1, '#263235'],
  ]);
  c.fillRect(0, 28, w, 14);
  for (let x = 0; x < w; x += 8) {
    c.strokeStyle = 'rgba(0,0,0,0.22)';
    c.lineWidth = 0.3;
    c.beginPath();
    c.moveTo(x, 28.4);
    c.lineTo(x, 41.6);
    c.stroke();
  }
  // Skirting board.
  c.fillStyle = lin(c, 0, 42, 0, h, [
    [0, '#414e52'],
    [0.3, '#344043'],
    [1, '#0b1113'],
  ]);
  c.fillRect(0, 42, w, 6);
  c.fillStyle = 'rgba(170,200,195,0.1)';
  c.fillRect(0, 42, w, 0.5);
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(0, h - 1, w, 1);
  // Grime and scratches.
  c.globalAlpha = 0.35;
  for (let i = 0; i < 12; i++) {
    const x = r() * w;
    const y = 6 + r() * (h - 16);
    c.fillStyle = r() > 0.5 ? 'rgba(8,12,13,0.28)' : 'rgba(130,150,146,0.05)';
    c.beginPath();
    c.ellipse(x, y, 1 + r() * 4, 0.4 + r() * 1.6, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  if (night >= 4) {
    for (let i = 0; i < 3; i++) {
      const x = r() * w;
      c.strokeStyle = 'rgba(8,5,4,0.45)';
      c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(x, 4);
      c.lineTo(x + (r() - 0.5) * 5, 16 + r() * 18);
      c.lineTo(x + (r() - 0.5) * 9, 30 + r() * 12);
      c.stroke();
    }
    c.fillStyle = rad(c, r() * w, 14, 1, 14, [
      [0, 'rgba(40,20,12,0.18)'],
      [1, 'rgba(40,20,12,0)'],
    ]);
    c.fillRect(0, 0, w, h);
  }
}

function windowCity(c: Ctx, seed: number, broken = false): void {
  const w = 48;
  const h = 36;
  const r = rng(seed);
  // Recess and frame.
  fillRR(c, 0, 0, w, h, 1, '#0b1215');
  c.fillStyle = '#080f13';
  c.fillRect(2.2, 2.2, w - 4.4, h - 4.4);
  // Night sky.
  c.fillStyle = lin(c, 0, 2, 0, h - 2, [
    [0, '#0c1a22'],
    [0.55, '#0a141a'],
    [1, '#081014'],
  ]);
  c.fillRect(2.2, 2.2, w - 4.4, h - 4.4);
  // Haze over the city.
  c.fillStyle = rad(c, w * 0.62, 16, 1, 22, [
    [0, 'rgba(120,150,150,0.1)'],
    [1, 'rgba(120,150,150,0)'],
  ]);
  c.fillRect(2, 2, w - 4, h - 4);
  // Skyline.
  for (let i = 0; i < 14; i++) {
    const bw = 2.5 + r() * 6;
    const bh = 4 + r() * 17;
    const x = 2 + r() * (w - 5 - bw);
    const y = h - 3 - bh;
    c.fillStyle = lin(c, x, y, x, h - 3, [
      [0, '#060d10'],
      [1, '#04090b'],
    ]);
    c.fillRect(x, y, bw, bh);
    // Lit windows.
    for (let wy = y + 1.2; wy < h - 5; wy += 2.4) {
      for (let wx = x + 0.8; wx < x + bw - 0.8; wx += 1.6) {
        if (r() > 0.68) {
          c.fillStyle = r() > 0.5 ? 'rgba(201,160,94,0.75)' : 'rgba(111,142,147,0.55)';
          c.fillRect(wx, wy, 0.7, 0.9);
        }
      }
    }
  }
  c.fillStyle = '#050a0c';
  c.fillRect(2.2, h - 4.6, w - 4.4, 2.4);
  // Glass reflections.
  c.globalAlpha = 0.1;
  c.fillStyle = lin(c, 4, 0, 20, 30, [
    [0, '#cfe0dc'],
    [0.5, 'rgba(207,224,220,0.3)'],
    [1, 'rgba(207,224,220,0)'],
  ]);
  c.beginPath();
  c.moveTo(4, h - 3);
  c.lineTo(14, 3);
  c.lineTo(20, 3);
  c.lineTo(9, h - 3);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  // Mullion and frame.
  fillRR(c, 0, 0, 1.8, h, 0.4, lin(c, 0, 0, 1.8, 0, [
    [0, '#2e3a3d'],
    [1, '#151e21'],
  ]));
  fillRR(c, w - 1.8, 0, 1.8, h, 0.4, lin(c, 0, 0, 1.8, 0, [
    [0, '#151e21'],
    [1, '#2e3a3d'],
  ]));
  fillRR(c, 0, 0, w, 1.8, 0.4, '#2b373a');
  fillRR(c, 0, h - 2.2, w, 2.2, 0.4, '#1b2427');
  c.fillStyle = '#10181b';
  c.fillRect(w / 2 - 0.6, 1.8, 1.2, h - 4);
  if (broken) {
    c.strokeStyle = 'rgba(4,8,10,0.9)';
    c.lineWidth = 0.5;
    c.beginPath();
    c.moveTo(11, 5);
    c.lineTo(18, 14);
    c.lineTo(14, 19);
    c.lineTo(23, 27);
    c.moveTo(18, 14);
    c.lineTo(29, 10);
    c.lineTo(36, 22);
    c.moveTo(23, 27);
    c.lineTo(31, 30);
    c.stroke();
    c.fillStyle = 'rgba(3,7,9,0.85)';
    c.beginPath();
    c.moveTo(16, 16);
    c.lineTo(22, 13);
    c.lineTo(24, 22);
    c.lineTo(18, 24);
    c.closePath();
    c.fill();
  }
}

function door(c: Ctx, label: boolean): void {
  const w = 20;
  const h = 34;
  shadow(c, w / 2, h - 0.4, 11, 1.4, 0.35);
  // Frame.
  fillRR(c, 0, 0, w, h, 0.8, lin(c, 0, 0, w, 0, [
    [0, '#2b373a'],
    [0.5, '#1a2427'],
    [1, '#111a1d'],
  ]));
  // Door leaf.
  fillRR(c, 1.8, 1.6, w - 3.6, h - 2.6, 0.4, lin(c, 0, 0, 0, h, [
    [0, '#263135'],
    [0.5, '#1f292d'],
    [1, '#151e21'],
  ]));
  // Inset panels.
  fillRR(c, 3.4, 3.4, w - 6.8, 12, 0.3, lin(c, 0, 3, 0, 15, [
    [0, '#1b2529'],
    [1, '#141d20'],
  ]));
  fillRR(c, 3.4, 18.4, w - 6.8, 11.5, 0.3, lin(c, 0, 18, 0, 30, [
    [0, '#1b2529'],
    [1, '#141d20'],
  ]));
  c.strokeStyle = 'rgba(160,190,185,0.06)';
  c.lineWidth = 0.35;
  c.beginPath();
  c.moveTo(3.4, 3.4);
  c.lineTo(w - 3.4, 3.4);
  c.moveTo(3.4, 18.4);
  c.lineTo(w - 3.4, 18.4);
  c.stroke();
  // Label plate.
  if (label) {
    fillRR(c, 6.2, 7, 7.6, 3.6, 0.4, lin(c, 0, 7, 0, 10.6, [
      [0, '#4a5859'],
      [1, '#2c383a'],
    ]));
    c.fillStyle = 'rgba(220,230,225,0.35)';
    c.fillRect(7, 8, 4.6, 0.4);
    c.fillRect(7, 9, 3.2, 0.4);
  }
  // Handle.
  fillRR(c, w - 4.9, 20, 1.5, 3.8, 0.6, lin(c, 0, 20, 0, 23.8, [
    [0, '#d9b174'],
    [0.5, '#a37c47'],
    [1, '#6e522c'],
  ]));
  ell(c, w - 4.2, 24.7, 1.5, 0.8, '#8a6534');
  // Leaf edge and threshold.
  c.fillStyle = 'rgba(0,0,0,0.5)';
  c.fillRect(1.6, 1.6, 0.6, h - 3.8);
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.fillRect(0, h - 1, w, 1);
  c.fillStyle = 'rgba(170,200,195,0.05)';
  c.fillRect(2, 1.6, w - 4, 0.6);
}

// ── props ───────────────────────────────────────────────────────────────────

type PropDraw = (c: Ctx, seed: number) => void;

const props: Record<string, { w: number; h: number; draw: PropDraw }> = {
  desk: {
    w: 48,
    h: 34,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 24, 33, 22, 1.6, 0.4);
      // Monitor.
      fillRR(c, 9, 0.4, 30, 19.4, 1.2, lin(c, 9, 0, 39, 20, [
        [0, '#1b2427'],
        [1, '#0c1315'],
      ]));
      fillRR(c, 10.4, 1.8, 27.2, 15.4, 0.7, lin(c, 10, 2, 38, 17, [
        [0, '#16363a'],
        [0.55, '#0f2428'],
        [1, '#0a171a'],
      ]));
      // Screen content and glow.
      c.globalAlpha = 0.55;
      c.fillStyle = 'rgba(150,205,192,0.5)';
      c.fillRect(12.4, 3.6, 9, 0.5);
      c.fillRect(12.4, 5.2, 5.4, 0.35);
      for (let i = 0; i < 5; i++) {
        c.fillStyle = `rgba(130,190,178,${0.12 + r() * 0.16})`;
        c.fillRect(12.4, 7 + i * 1.7, 5 + r() * 17, 0.4);
      }
      c.globalAlpha = 1;
      c.fillStyle = rad(c, 24, 9, 1, 16, [
        [0, 'rgba(140,200,188,0.18)'],
        [1, 'rgba(140,200,188,0)'],
      ]);
      c.fillRect(10, 1, 28, 17);
      // Bezel edge.
      c.strokeStyle = 'rgba(170,200,195,0.08)';
      c.lineWidth = 0.35;
      c.strokeRect(10.4, 1.8, 27.2, 15.4);
      // Stand.
      fillRR(c, 21.4, 16.8, 5.2, 3.4, 0.3, '#141d20');
      fillRR(c, 16.5, 19.6, 15, 1.4, 0.4, lin(c, 0, 19.6, 0, 21, [
        [0, '#263235'],
        [1, '#10181a'],
      ]));
      // Desk top.
      fillRR(c, 0, 21.4, 48, 8, 0.7, lin(c, 0, 21, 0, 30, [
        [0, '#3a4749'],
        [0.25, '#2e3a3c'],
        [1, '#1c2629'],
      ]));
      c.fillStyle = 'rgba(190,215,208,0.12)';
      c.fillRect(1, 21.6, 46, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, 28.6, 48, 1.4);
      // Legs.
      fillRR(c, 2.2, 29.6, 2.6, 3.8, 0.3, '#141d20');
      fillRR(c, 43.2, 29.6, 2.6, 3.8, 0.3, '#141d20');
      // Phone.
      fillRR(c, 3, 23.4, 12, 4.8, 0.8, lin(c, 0, 23, 0, 28, [
        [0, '#263134'],
        [1, '#0d1416'],
      ]));
      fillRR(c, 4.4, 22.6, 7.6, 1.8, 0.8, '#1b2528');
      c.fillStyle = 'rgba(201,160,94,0.7)';
      c.fillRect(5.2, 24.6, 1.2, 0.7);
      c.fillStyle = 'rgba(150,190,182,0.25)';
      c.fillRect(7.4, 24.6, 1.2, 0.7);
      // Papers.
      c.save();
      c.translate(31.4, 26.2);
      c.rotate(-0.04);
      fillRR(c, -4.6, -2.8, 9.2, 6, 0.2, lin(c, 0, -3, 0, 3, [
        [0, '#c8c2b0'],
        [1, '#a8a291'],
      ]));
      c.fillStyle = 'rgba(80,78,68,0.6)';
      c.fillRect(-3.6, -1.6, 7, 0.4);
      c.fillRect(-3.6, -0.4, 5.2, 0.4);
      c.fillRect(-3.6, 0.8, 6, 0.4);
      c.restore();
      // Mug.
      fillRR(c, 38.8, 23.4, 5, 5, 0.7, lin(c, 0, 23, 0, 28.4, [
        [0, '#4a5859'],
        [1, '#263134'],
      ]));
      ell(c, 41.3, 23.6, 2.2, 0.8, '#0d1416');
      c.strokeStyle = '#3a4749';
      c.lineWidth = 0.8;
      c.beginPath();
      c.arc(44.4, 25.7, 1.5, -1.2, 1.2);
      c.stroke();
      c.strokeStyle = 'rgba(200,220,212,0.18)';
      c.lineWidth = 0.4;
      c.beginPath();
      c.moveTo(40, 22.2);
      c.bezierCurveTo(39.2, 20.6, 41, 20, 40.4, 18.6);
      c.stroke();
      // Cable.
      c.strokeStyle = 'rgba(5,9,10,0.7)';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(14, 33);
      c.bezierCurveTo(13, 30.4, 18, 30, 20, 33);
      c.stroke();
    },
  },
  deskBare: {
    w: 48,
    h: 30,
    draw: (c, seed) => {
      shadow(c, 24, 29, 22, 1.4, 0.35);
      fillRR(c, 0, 14, 48, 8, 0.7, lin(c, 0, 14, 0, 22, [
        [0, '#3a4749'],
        [0.25, '#2e3a3c'],
        [1, '#1c2629'],
      ]));
      c.fillStyle = 'rgba(190,215,208,0.12)';
      c.fillRect(1, 14.2, 46, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, 20.6, 48, 1.2);
      fillRR(c, 2.2, 22, 2.6, 5.6, 0.3, '#141d20');
      fillRR(c, 43.2, 22, 2.6, 5.6, 0.3, '#141d20');
      // Folder.
      c.save();
      c.translate(12.4, 17.6);
      c.rotate(-0.05);
      fillRR(c, -5, -2.6, 10, 5.4, 0.2, '#b7b1a0');
      c.fillStyle = 'rgba(80,78,68,0.55)';
      c.fillRect(-4, -1.4, 7.4, 0.4);
      c.fillRect(-4, -0.2, 5.4, 0.4);
      c.restore();
      const r = rng(seed);
      // Mug.
      fillRR(c, 33, 15.6, 5, 5, 0.7, lin(c, 0, 15, 0, 20.6, [
        [0, '#4a5859'],
        [1, '#263134'],
      ]));
      ell(c, 35.5, 15.8, 2.2, 0.8, '#0d1416');
      c.strokeStyle = 'rgba(200,220,212,0.16)';
      c.lineWidth = 0.4;
      if (r() > 0.3) {
        c.beginPath();
        c.moveTo(34, 14.4);
        c.bezierCurveTo(33.2, 12.8, 35, 12.2, 34.4, 10.8);
        c.stroke();
      }
    },
  },
  chair: {
    w: 16,
    h: 24,
    draw: (c) => {
      shadow(c, 8, 23.2, 6.4, 1.1, 0.4);
      // Backrest.
      fillRR(c, 6.1, 0.6, 3.8, 9.4, 1.6, lin(c, 0, 0, 16, 10, [
        [0, '#33403f'],
        [0.6, '#232d30'],
        [1, '#161f22'],
      ]));
      c.strokeStyle = 'rgba(160,190,185,0.1)';
      c.lineWidth = 0.3;
      strokeRR(c, 6.4, 0.9, 3.2, 8.8, 1.4, 'rgba(160,190,185,0.1)', 0.3);
      // Seat.
      fillRR(c, 3.2, 9.6, 9.6, 3.8, 1.1, lin(c, 3, 9, 13, 13, [
        [0, '#303b3d'],
        [0.55, '#243033'],
        [1, '#182124'],
      ]));
      c.strokeStyle = 'rgba(0,0,0,0.4)';
      c.lineWidth = 0.4;
      c.beginPath();
      c.moveTo(3.6, 12.8);
      c.lineTo(12.4, 12.8);
      c.stroke();
      // Gas lift.
      fillRR(c, 7.4, 13.4, 1.2, 5.2, 0.3, lin(c, 7, 13, 9, 18, [
        [0, '#5b6a6b'],
        [1, '#242f31'],
      ]));
      // Five-star base.
      c.strokeStyle = '#202b2e';
      c.lineWidth = 0.9;
      c.beginPath();
      c.moveTo(8, 18.4);
      c.lineTo(2.4, 22.2);
      c.moveTo(8, 18.4);
      c.lineTo(13.6, 22.2);
      c.moveTo(8, 18.4);
      c.lineTo(4.4, 23);
      c.moveTo(8, 18.4);
      c.lineTo(11.6, 23);
      c.stroke();
      c.fillStyle = '#0e1618';
      ell(c, 2.4, 22.6, 1.1, 0.7, '#0e1618');
      ell(c, 13.6, 22.6, 1.1, 0.7, '#0e1618');
      ell(c, 4.4, 23.4, 1.1, 0.7, '#0e1618');
      ell(c, 11.6, 23.4, 1.1, 0.7, '#0e1618');
    },
  },
  cabinet: {
    w: 18,
    h: 30,
    draw: (c) => {
      shadow(c, 9, 29.2, 9.4, 1.2, 0.4);
      fillRR(c, 0, 0, 18, 30, 0.8, lin(c, 0, 0, 18, 30, [
        [0, '#334044'],
        [0.5, '#232e31'],
        [1, '#131c1f'],
      ]));
      fillRR(c, 1.4, 1.4, 15.2, 26.8, 0.4, lin(c, 0, 0, 0, 30, [
        [0, '#263235'],
        [1, '#182225'],
      ]));
      for (let i = 0; i < 3; i++) {
        const y = 2.6 + i * 8.5;
        fillRR(c, 2.4, y, 13.2, 7, 0.3, lin(c, 0, y, 0, y + 7, [
          [0, '#2b373a'],
          [1, '#192326'],
        ]));
        c.fillStyle = 'rgba(170,200,195,0.08)';
        c.fillRect(2.8, y + 0.3, 12.4, 0.4);
        c.fillStyle = 'rgba(0,0,0,0.45)';
        c.fillRect(2.4, y + 7, 13.2, 0.5);
        // Handle.
        fillRR(c, 7.2, y + 3.4, 3.6, 0.9, 0.4, '#59696b');
        c.fillStyle = 'rgba(0,0,0,0.5)';
        c.fillRect(7.4, y + 4.2, 3.2, 0.4);
      }
      // Keyhole.
      ell(c, 14, 26.4, 0.5, 0.5, '#0a1012');
    },
  },
  shelf: {
    w: 32,
    h: 36,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 16, 35.2, 16.4, 1.4, 0.4);
      fillRR(c, 0, 0, 32, 36, 0.6, lin(c, 0, 0, 32, 0, [
        [0, '#3a3128'],
        [0.5, '#2a231d'],
        [1, '#181410'],
      ]));
      fillRR(c, 1.4, 2, 29.2, 32, 0.3, lin(c, 0, 0, 0, 36, [
        [0, '#191310'],
        [1, '#100c0a'],
      ]));
      for (let s = 0; s < 3; s++) {
        const y = 7 + s * 10;
        // Books.
        let x = 2.2;
        while (x < 29.4) {
          const bw = 1.4 + r() * 2.2;
          const bh = 4.2 + r() * 2.6;
          const cols = ['#4a4038', '#3c4744', '#4b3a3a', '#3d3f4a', '#4c4a3c', '#33413f'];
          c.fillStyle = cols[Math.floor(r() * cols.length)];
          c.fillRect(x, y - bh, bw, bh);
          c.fillStyle = 'rgba(255,255,255,0.06)';
          c.fillRect(x, y - bh, bw, 0.3);
          c.fillStyle = 'rgba(0,0,0,0.3)';
          c.fillRect(x + bw - 0.2, y - bh, 0.2, bh);
          x += bw + 0.5 + r() * 0.8;
        }
        // Shelf board.
        fillRR(c, 2, y, 28, 1.1, 0.2, lin(c, 0, y, 0, y + 1.2, [
          [0, '#4a3d30'],
          [1, '#241c16'],
        ]));
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.fillRect(2, y + 1.1, 28, 0.6);
      }
      c.fillStyle = 'rgba(180,205,198,0.06)';
      c.fillRect(1.6, 1.8, 1, 32);
    },
  },
  boxes: {
    w: 26,
    h: 26,
    draw: (c) => {
      shadow(c, 13, 25.2, 12.4, 1.2, 0.4);
      // Large box.
      fillRR(c, 0.4, 6, 25, 19.6, 0.4, lin(c, 0, 6, 26, 26, [
        [0, '#4a4131'],
        [0.5, '#3a3327'],
        [1, '#282319'],
      ]));
      c.fillStyle = 'rgba(210,190,150,0.12)';
      c.fillRect(1, 6.6, 23.6, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(1, 24, 23.8, 1.4);
      // Tape.
      c.fillStyle = 'rgba(150,130,96,0.35)';
      c.fillRect(11.4, 6, 2.6, 19.4);
      c.fillStyle = 'rgba(0,0,0,0.2)';
      c.fillRect(11.4, 6, 0.4, 19.4);
      // Label.
      fillRR(c, 3.2, 12.4, 6.4, 3.6, 0.2, '#c2bba8');
      c.fillStyle = 'rgba(70,65,55,0.55)';
      c.fillRect(3.8, 13.2, 4.8, 0.4);
      c.fillRect(3.8, 14.2, 3.6, 0.4);
      // Small box on top.
      fillRR(c, 16.4, 0.6, 9.2, 7.2, 0.3, lin(c, 0, 0, 26, 8, [
        [0, '#524736'],
        [1, '#2e2820'],
      ]));
      c.fillStyle = 'rgba(190,170,130,0.16)';
      c.fillRect(16.8, 1, 8.4, 0.4);
      c.fillStyle = 'rgba(150,130,96,0.3)';
      c.fillRect(20.4, 0.6, 1.4, 7.2);
    },
  },
  plant: {
    w: 18,
    h: 28,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 9, 27, 6.4, 1.1, 0.4);
      // Leaves.
      for (let i = 0; i < 9; i++) {
        const a = -Math.PI / 2 + (i - 4) * 0.3 + (r() - 0.5) * 0.15;
        const len = 8 + r() * 7;
        const tipX = 9 + Math.cos(a) * len * 0.9;
        const tipY = 17 + Math.sin(a) * len;
        const midX = 9 + Math.cos(a) * len * 0.45 + (r() - 0.5) * 3;
        const midY = 17 + Math.sin(a) * len * 0.5;
        const wdt = 1.2 + r() * 0.9;
        c.beginPath();
        c.moveTo(9, 17.5);
        c.quadraticCurveTo(midX - wdt, midY, tipX, tipY);
        c.quadraticCurveTo(midX + wdt, midY + 1, 9, 17.5);
        c.fillStyle = lin(c, 9, 17, tipX, tipY, [
          [0, '#2f4435'],
          [1, r() > 0.5 ? '#5c7a52' : '#496647'],
        ]);
        c.fill();
        c.strokeStyle = 'rgba(190,220,180,0.12)';
        c.lineWidth = 0.3;
        c.beginPath();
        c.moveTo(9, 17.5);
        c.quadraticCurveTo(midX, midY, tipX, tipY);
        c.stroke();
      }
      // Pot.
      fillRR(c, 4.4, 19.4, 9.2, 7.6, 0.6, lin(c, 0, 19, 0, 27, [
        [0, '#403c35'],
        [0.5, '#2d2a25'],
        [1, '#1b1916'],
      ]));
      c.fillStyle = 'rgba(200,190,170,0.12)';
      c.fillRect(5, 19.6, 8, 0.6);
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(4.6, 25.8, 8.8, 0.5);
      c.fillStyle = '#171310';
      c.fillRect(5.4, 19.2, 7.2, 1);
    },
  },
  sofa: {
    w: 42,
    h: 24,
    draw: (c) => {
      shadow(c, 21, 23.2, 20.4, 1.4, 0.4);
      // Backrest.
      fillRR(c, 0.6, 3.4, 40.8, 12.4, 2.2, lin(c, 0, 3, 0, 16, [
        [0, '#3a4447'],
        [0.5, '#2c3639'],
        [1, '#1e272a'],
      ]));
      // Cushions.
      fillRR(c, 2.6, 7, 17.6, 8.6, 1.6, lin(c, 2, 7, 2, 15.6, [
        [0, '#374245'],
        [1, '#283235'],
      ]));
      fillRR(c, 21.8, 7, 17.6, 8.6, 1.6, lin(c, 21, 7, 21, 15.6, [
        [0, '#374245'],
        [1, '#283235'],
      ]));
      c.strokeStyle = 'rgba(190,215,210,0.07)';
      c.lineWidth = 0.4;
      strokeRR(c, 3, 7.4, 16.8, 7.8, 1.4, 'rgba(190,215,210,0.07)', 0.4);
      strokeRR(c, 22.2, 7.4, 16.8, 7.8, 1.4, 'rgba(190,215,210,0.07)', 0.4);
      // Seat.
      fillRR(c, 1.4, 14.6, 39.2, 5, 1.2, lin(c, 0, 14, 0, 20, [
        [0, '#2f3a3d'],
        [1, '#20292c'],
      ]));
      // Arms.
      fillRR(c, 0, 5, 4, 14, 1.6, lin(c, 0, 0, 4, 0, [
        [0, '#333e41'],
        [1, '#20292c'],
      ]));
      fillRR(c, 38, 5, 4, 14, 1.6, lin(c, 0, 0, 4, 0, [
        [0, '#333e41'],
        [1, '#20292c'],
      ]));
      // Legs.
      c.fillStyle = '#121a1c';
      c.fillRect(2.2, 19.6, 2, 3.2);
      c.fillRect(37.8, 19.6, 2, 3.2);
      c.fillRect(6, 19.6, 1.8, 2.4);
      c.fillRect(34.2, 19.6, 1.8, 2.4);
    },
  },
  table: {
    w: 32,
    h: 24,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 16, 23.2, 14.4, 1.2, 0.4);
      // Top.
      fillRR(c, 0, 6, 32, 8.6, 0.9, lin(c, 0, 6, 0, 15, [
        [0, '#4b4133'],
        [0.3, '#3a3227'],
        [1, '#241d16'],
      ]));
      c.fillStyle = 'rgba(220,200,165,0.13)';
      c.fillRect(1, 6.4, 30, 0.5);
      c.strokeStyle = 'rgba(0,0,0,0.22)';
      c.lineWidth = 0.3;
      for (let i = 0; i < 3; i++) {
        const y = 8 + r() * 5;
        c.beginPath();
        c.moveTo(1, y);
        c.bezierCurveTo(8, y + 0.6, 22, y - 0.6, 31, y);
        c.stroke();
      }
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(0, 14, 32, 1.2);
      // Legs.
      fillRR(c, 2.6, 15.2, 2.4, 8.8, 0.3, '#241d16');
      fillRR(c, 27, 15.2, 2.4, 8.8, 0.3, '#241d16');
      // Papers.
      c.save();
      c.translate(10, 10.2);
      c.rotate(-0.06);
      fillRR(c, -3.6, -2.2, 7.2, 4.6, 0.15, '#c3bcaa');
      c.fillStyle = 'rgba(70,66,56,0.5)';
      c.fillRect(-2.8, -1.2, 5.4, 0.3);
      c.fillRect(-2.8, -0.2, 4, 0.3);
      c.restore();
      // Mug.
      fillRR(c, 21.6, 7.6, 4.8, 4.6, 0.6, lin(c, 0, 7, 0, 12, [
        [0, '#465456'],
        [1, '#222c2e'],
      ]));
      ell(c, 24, 7.8, 2.1, 0.7, '#101719');
      c.strokeStyle = '#3a4749';
      c.lineWidth = 0.7;
      c.beginPath();
      c.arc(26.9, 9.7, 1.4, -1.2, 1.2);
      c.stroke();
    },
  },
  coffee: {
    w: 20,
    h: 30,
    draw: (c) => {
      shadow(c, 10, 29.2, 10, 1.1, 0.4);
      fillRR(c, 0, 0, 20, 30, 0.9, lin(c, 0, 0, 20, 30, [
        [0, '#303c3f'],
        [0.5, '#1e292c'],
        [1, '#10181b'],
      ]));
      fillRR(c, 1.6, 1.6, 16.8, 26.8, 0.6, lin(c, 0, 0, 0, 30, [
        [0, '#222d30'],
        [1, '#141d20'],
      ]));
      // Water tank.
      fillRR(c, 3.2, 3.4, 6.4, 9.6, 0.5, lin(c, 0, 3, 0, 13, [
        [0, 'rgba(140,180,175,0.35)'],
        [1, 'rgba(70,100,100,0.2)'],
      ]));
      c.fillStyle = 'rgba(160,200,192,0.25)';
      c.fillRect(3.2, 8.2, 6.4, 4.8);
      // Screen.
      fillRR(c, 10.8, 3.6, 6, 4.4, 0.4, '#0a1113');
      c.fillStyle = 'rgba(190,160,100,0.55)';
      c.fillRect(11.6, 4.6, 4.4, 0.5);
      c.fillRect(11.6, 5.8, 3, 0.4);
      // Buttons.
      for (let i = 0; i < 3; i++) {
        ell(c, 12 + i * 2.2, 10.4, 0.55, 0.55, i === 0 ? '#c2574c' : '#59696b');
      }
      // Drip tray.
      fillRR(c, 3, 16.4, 13.6, 2, 0.3, lin(c, 0, 16, 0, 18.4, [
        [0, '#3c4749'],
        [1, '#151f21'],
      ]));
      // Cup.
      fillRR(c, 7, 18.6, 5.4, 4.4, 0.6, '#b8b1a0');
      c.fillStyle = '#2b2119';
      c.fillRect(7.4, 19.4, 4.6, 0.8);
      fillRR(c, 3.4, 24.6, 13, 2.4, 0.4, '#0c1315');
      c.fillStyle = 'rgba(190,215,208,0.08)';
      c.fillRect(1.6, 1.8, 0.5, 26);
    },
  },
  water: {
    w: 14,
    h: 26,
    draw: (c) => {
      shadow(c, 7, 25.2, 6.4, 1, 0.4);
      // Bottle.
      fillRR(c, 2.8, 0.4, 8.4, 9.4, 2.4, lin(c, 0, 0, 0, 10, [
        [0, 'rgba(170,205,200,0.5)'],
        [0.5, 'rgba(110,150,148,0.35)'],
        [1, 'rgba(80,115,115,0.3)'],
      ]));
      c.fillStyle = 'rgba(190,225,218,0.35)';
      c.fillRect(3.2, 2, 2.2, 5.4);
      fillRR(c, 4, 8.2, 6, 1.8, 0.4, 'rgba(80,115,115,0.4)');
      // Stand.
      fillRR(c, 4.2, 10.6, 5.6, 5.4, 0.5, lin(c, 0, 10, 0, 16, [
        [0, '#33403f'],
        [1, '#182124'],
      ]));
      // Taps.
      fillRR(c, 4.6, 12.4, 1.4, 1.8, 0.3, '#7f9691');
      fillRR(c, 8, 12.4, 1.4, 1.8, 0.3, '#c2574c');
      c.fillStyle = '#0d1416';
      c.fillRect(5, 16, 1, 1.2);
      c.fillRect(8.4, 16, 1, 1.2);
      // Base.
      fillRR(c, 2.2, 18.4, 9.6, 6.2, 0.5, lin(c, 0, 18, 0, 25, [
        [0, '#2a3538'],
        [1, '#121a1d'],
      ]));
      c.fillStyle = 'rgba(170,200,195,0.1)';
      c.fillRect(2.6, 18.6, 1, 5.8);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(2.2, 23.6, 9.6, 1);
    },
  },
  lockers: {
    w: 20,
    h: 32,
    draw: (c) => {
      shadow(c, 10, 31.2, 10.4, 1.1, 0.4);
      fillRR(c, 0, 0, 20, 32, 0.6, '#0d1416');
      for (let i = 0; i < 2; i++) {
        const x = 1.2 + i * 9;
        fillRR(c, x, 1.2, 8, 29.6, 0.3, lin(c, x, 0, x + 8, 0, [
          [0, i ? '#2b3639' : '#323e41'],
          [1, i ? '#1c2629' : '#222c2f'],
        ]));
        // Vents.
        c.fillStyle = 'rgba(0,0,0,0.4)';
        for (let v = 0; v < 3; v++) c.fillRect(x + 2, 4 + v * 1.4, 4, 0.5);
        c.fillStyle = 'rgba(170,200,195,0.07)';
        c.fillRect(x + 0.4, 1.6, 0.5, 28.6);
        // Handle.
        fillRR(c, x + 5.2, 17.6, 1.4, 4.4, 0.4, lin(c, 0, 0, 1, 0, [
          [0, '#b9c5c1'],
          [1, '#697774'],
        ]));
        c.fillStyle = '#0b1113';
        c.fillRect(x + 5.6, 16, 0.8, 1.2);
      }
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, 30.6, 20, 1.4);
    },
  },
  vending: {
    w: 24,
    h: 34,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 12, 33.2, 12.4, 1.2, 0.4);
      fillRR(c, 0, 0, 24, 34, 0.9, lin(c, 0, 0, 24, 0, [
        [0, '#2b373a'],
        [1, '#141d20'],
      ]));
      // Lit window.
      fillRR(c, 1.6, 1.6, 15.4, 24, 0.5, lin(c, 0, 0, 0, 26, [
        [0, 'rgba(150,190,180,0.2)'],
        [1, 'rgba(60,90,92,0.16)'],
      ]));
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          const cols = ['#8a5a4a', '#c9a05e', '#5c7a6b', '#6b7f8a'];
          fillRR(c, 2.6 + col * 4.9, 3 + row * 5.6, 3.4, 4, 0.4, cols[Math.floor(r() * 4)]);
          c.fillStyle = 'rgba(255,255,255,0.12)';
          c.fillRect(2.8 + col * 4.9, 3.2 + row * 5.6, 1.2, 3.4);
        }
        c.fillStyle = 'rgba(0,0,0,0.3)';
        c.fillRect(1.8, 7.2 + row * 5.6, 15, 0.7);
      }
      // Control column.
      fillRR(c, 18, 2.6, 4.6, 12.6, 0.4, '#1a2427');
      c.fillStyle = 'rgba(190,165,105,0.6)';
      c.fillRect(19, 4, 2.6, 0.6);
      c.fillStyle = '#0b1113';
      for (let i = 0; i < 4; i++) c.fillRect(19, 6.4 + i * 1.6, 2.6, 0.6);
      // Slot and tray.
      fillRR(c, 18, 17, 4.6, 7.8, 0.4, '#0c1315');
      c.fillStyle = '#0a1012';
      c.fillRect(2.6, 27, 14.4, 4.4);
      c.fillStyle = 'rgba(190,215,208,0.08)';
      c.fillRect(2.6, 27, 14.4, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, 32, 24, 2);
    },
  },
  rack: {
    w: 22,
    h: 38,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 11, 37.2, 11.4, 1.2, 0.4);
      fillRR(c, 0, 0, 22, 38, 0.7, lin(c, 0, 0, 22, 0, [
        [0, '#2a3538'],
        [1, '#10181a'],
      ]));
      fillRR(c, 1.4, 1.4, 19.2, 35.2, 0.4, '#0a1113');
      for (let i = 0; i < 7; i++) {
        const y = 3 + i * 4.7;
        fillRR(c, 2.6, y, 16.8, 3.6, 0.25, lin(c, 0, y, 0, y + 3.6, [
          [0, '#222e31'],
          [1, '#141d20'],
        ]));
        // Vents and status LEDs.
        c.fillStyle = 'rgba(0,0,0,0.45)';
        for (let v = 0; v < 3; v++) c.fillRect(3.4, y + 0.8 + v * 0.9, 6, 0.35);
        c.fillStyle = r() > 0.25 ? '#8fbfa8' : '#3a4749';
        c.fillRect(16.4, y + 1.2, 0.7, 0.7);
        c.fillStyle = r() > 0.5 ? '#c9a05e' : '#3a4749';
        c.fillRect(17.6, y + 1.2, 0.7, 0.7);
      }
      // Glass door reflection.
      c.fillStyle = lin(c, 0, 0, 20, 38, [
        [0, 'rgba(190,220,212,0.06)'],
        [0.5, 'rgba(190,220,212,0.012)'],
        [1, 'rgba(190,220,212,0.05)'],
      ]);
      c.fillRect(1.4, 1.4, 19.2, 35.2);
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(0, 36.4, 22, 1.6);
      c.fillStyle = 'rgba(190,215,208,0.15)';
      c.fillRect(9.6, 34.6, 2.8, 0.6);
    },
  },
  monitorBank: {
    w: 46,
    h: 32,
    draw: (c, seed) => {
      const r = rng(seed);
      fillRR(c, 0, 0, 46, 4, 0.6, lin(c, 0, 0, 0, 4, [
        [0, '#32403f'],
        [1, '#1a2427'],
      ]));
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 3; col++) {
          const x = 1 + col * 15.2;
          const y = 3.4 + row * 14;
          fillRR(c, x, y, 14, 12.4, 0.6, lin(c, x, y, x, y + 12, [
            [0, '#2b373a'],
            [1, '#141d20'],
          ]));
          fillRR(c, x + 1, y + 1, 12, 9.4, 0.4, lin(c, x, y, x + 12, y + 9, [
            [0, '#173437'],
            [1, '#091518'],
          ]));
          // Signal on screen.
          c.fillStyle = `rgba(140,190,178,${0.18})`;
          for (let i = 0; i < 4; i++) {
            c.fillRect(x + 2, y + 2.2 + i * 1.8, 2 + r() * 8, 0.35);
          }
          c.fillStyle = 'rgba(150,200,188,0.18)';
          c.fillRect(x + 1, y + 1, 12, 9.4);
          c.fillStyle = '#0a1113';
          c.fillRect(x + 5.6, y + 10.4, 2.8, 0.7);
          c.fillStyle = r() > 0.8 ? '#c2574c' : '#7fae8b';
          c.fillRect(x + 12.2, y + 10.4, 0.6, 0.6);
        }
      }
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(0, 30.4, 46, 1.6);
      c.fillStyle = rad(c, 23, 10, 2, 26, [
        [0, 'rgba(140,190,178,0.08)'],
        [1, 'rgba(140,190,178,0)'],
      ]);
      c.fillRect(0, 0, 46, 32);
    },
  },
  whiteboard: {
    w: 50,
    h: 26,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 25, 25.2, 25, 0.9, 0.3);
      fillRR(c, 0, 0, 50, 26, 0.6, lin(c, 0, 0, 0, 26, [
        [0, '#323d40'],
        [1, '#1a2326'],
      ]));
      fillRR(c, 1.2, 1.2, 47.6, 21.6, 0.3, lin(c, 0, 0, 0, 26, [
        [0, '#d3d3c6'],
        [0.7, '#c2c2b4'],
        [1, '#adaea0'],
      ]));
      // Writing.
      c.strokeStyle = 'rgba(48,64,66,0.55)';
      c.lineWidth = 0.35;
      for (let i = 0; i < 8; i++) {
        c.beginPath();
        c.moveTo(3 + r() * 5, 4 + i * 2.2);
        c.lineTo(18 + r() * 26, 4 + i * 2.2);
        c.stroke();
      }
      c.strokeStyle = 'rgba(90,60,50,0.5)';
      c.strokeRect(33, 4.4, 11, 7.4);
      c.beginPath();
      c.moveTo(33, 8);
      c.lineTo(44, 8);
      c.moveTo(38.5, 4.4);
      c.lineTo(38.5, 11.8);
      c.stroke();
      // Marker tray.
      fillRR(c, 0, 22.8, 50, 3.2, 0.3, lin(c, 0, 22, 0, 26, [
        [0, '#303c3f'],
        [1, '#151e21'],
      ]));
      c.fillStyle = '#c2574c';
      c.fillRect(4, 23.4, 4.4, 0.8);
      c.fillStyle = '#5c7a6b';
      c.fillRect(10, 23.4, 4, 0.8);
      c.fillStyle = 'rgba(190,215,208,0.12)';
      c.fillRect(1.2, 1.2, 47.6, 0.6);
    },
  },
  clock: {
    w: 14,
    h: 14,
    draw: (c) => {
      shadow(c, 7, 13.4, 6.2, 0.8, 0.35);
      ell(c, 7, 7, 6.6, 6.6, lin(c, 1, 1, 13, 13, [
        [0, '#485456'],
        [0.5, '#283234'],
        [1, '#111a1c'],
      ]));
      ell(c, 7, 7, 5.6, 5.6, lin(c, 2, 2, 12, 12, [
        [0, '#e4dfca'],
        [0.7, '#cfcbb8'],
        [1, '#b5b1a0'],
      ]));
      c.strokeStyle = 'rgba(50,55,52,0.6)';
      c.lineWidth = 0.28;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        c.beginPath();
        c.moveTo(7 + Math.cos(a) * 4.5, 7 + Math.sin(a) * 4.5);
        c.lineTo(7 + Math.cos(a) * 5.1, 7 + Math.sin(a) * 5.1);
        c.stroke();
      }
      c.strokeStyle = '#252522';
      c.lineWidth = 0.55;
      c.beginPath();
      c.moveTo(7, 7);
      c.lineTo(7, 3.4);
      c.moveTo(7, 7);
      c.lineTo(9.8, 8.4);
      c.stroke();
      ell(c, 7, 7, 0.55, 0.55, '#8a2f2a');
      c.fillStyle = lin(c, 2, 2, 6, 7, [
        [0, 'rgba(255,255,255,0.22)'],
        [1, 'rgba(255,255,255,0)'],
      ]);
      c.beginPath();
      c.arc(7, 7, 5.6, Math.PI, Math.PI * 1.7);
      c.lineTo(7, 7);
      c.closePath();
      c.fill();
    },
  },
  exit: {
    w: 18,
    h: 9,
    draw: (c) => {
      c.fillStyle = rad(c, 9, 4.5, 2, 11, [
        [0, 'rgba(110,200,140,0.18)'],
        [1, 'rgba(110,200,140,0)'],
      ]);
      c.fillRect(-3, -4, 24, 17);
      fillRR(c, 0, 0, 18, 9, 0.8, lin(c, 0, 0, 0, 9, [
        [0, '#2d5a45'],
        [1, '#173327'],
      ]));
      c.strokeStyle = 'rgba(150,230,175,0.35)';
      c.lineWidth = 0.4;
      strokeRR(c, 0.4, 0.4, 17.2, 8.2, 0.6, 'rgba(150,230,175,0.35)', 0.4);
      // Door / running figure.
      c.fillStyle = '#9fe0b1';
      c.fillRect(3, 2, 3.2, 5);
      c.fillStyle = '#173327';
      c.fillRect(4, 2.8, 1.2, 3.4);
      c.fillStyle = '#9fe0b1';
      ell(c, 11, 2.6, 0.9, 0.9, '#9fe0b1');
      c.strokeStyle = '#9fe0b1';
      c.lineWidth = 0.8;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(10.6, 4);
      c.lineTo(9, 6);
      c.lineTo(10.6, 7.4);
      c.moveTo(9, 6);
      c.lineTo(12, 5.4);
      c.stroke();
      c.lineCap = 'butt';
      c.strokeStyle = '#9fe0b1';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(14, 3.6);
      c.lineTo(16, 4.5);
      c.lineTo(14, 5.4);
      c.stroke();
    },
  },
  sink: {
    w: 34,
    h: 20,
    draw: (c) => {
      shadow(c, 17, 19.2, 16, 0.9, 0.35);
      fillRR(c, 0, 4, 34, 14, 0.7, lin(c, 0, 4, 0, 18, [
        [0, '#394648'],
        [0.4, '#293437'],
        [1, '#182124'],
      ]));
      // Basins.
      for (let i = 0; i < 2; i++) {
        const x = 2.4 + i * 16.2;
        fillRR(c, x, 6, 13, 8.4, 1.6, lin(c, x, 6, x, 14, [
          [0, '#0c1416'],
          [1, '#1a2427'],
        ]));
        c.strokeStyle = 'rgba(180,210,205,0.1)';
        c.lineWidth = 0.4;
        strokeRR(c, x + 0.4, 6.4, 12.2, 7.6, 1.4, 'rgba(180,210,205,0.1)', 0.4);
        c.fillStyle = 'rgba(150,190,185,0.08)';
        c.fillRect(x + 2, 7, 3, 6);
        // Drain.
        ell(c, x + 6.5, 12, 0.8, 0.8, '#070c0e');
      }
      // Taps.
      for (let i = 0; i < 2; i++) {
        const x = 7.4 + i * 16.2;
        c.strokeStyle = lin(c, x, 2, x, 6, [
          [0, '#b9c7c3'],
          [1, '#5b6a6b'],
        ]);
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(x, 6.4);
        c.lineTo(x, 2.6);
        c.quadraticCurveTo(x, 1.4, x + 2.4, 1.4);
        c.stroke();
        fillRR(c, x - 1.2, 2.2, 2.4, 0.9, 0.3, '#7f8f8d');
      }
      c.fillStyle = 'rgba(190,215,208,0.1)';
      c.fillRect(1, 4.4, 32, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(0, 17.4, 34, 1.4);
    },
  },
  mirror: {
    w: 26,
    h: 22,
    draw: (c) => {
      shadow(c, 13, 21.2, 12.4, 0.8, 0.3);
      fillRR(c, 0, 0, 26, 22, 0.6, lin(c, 0, 0, 26, 22, [
        [0, '#3a4749'],
        [1, '#151e21'],
      ]));
      fillRR(c, 1.6, 1.6, 22.8, 18.8, 0.3, lin(c, 2, 2, 24, 20, [
        [0, '#2d4347'],
        [0.5, '#1e3235'],
        [1, '#132226'],
      ]));
      // Reflection.
      c.fillStyle = lin(c, 4, 18, 20, 4, [
        [0, 'rgba(180,210,205,0)'],
        [0.45, 'rgba(180,210,205,0.12)'],
        [0.55, 'rgba(180,210,205,0.16)'],
        [1, 'rgba(180,210,205,0)'],
      ]);
      c.beginPath();
      c.moveTo(4, 19);
      c.lineTo(12, 2);
      c.lineTo(17, 2);
      c.lineTo(8, 19);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(4,8,10,0.4)';
      c.lineWidth = 0.4;
      c.strokeRect(2, 2, 22, 18);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(0, 20.2, 26, 1.4);
    },
  },
  stall: {
    w: 34,
    h: 32,
    draw: (c) => {
      shadow(c, 17, 31.2, 17, 1, 0.35);
      // Side panels.
      for (const x of [0, 30]) {
        fillRR(c, x, 0, 4, 32, 0.3, lin(c, x, 0, x + 4, 0, [
          [0, '#3c494b'],
          [0.5, '#2a3639'],
          [1, '#192326'],
        ]));
        c.fillStyle = 'rgba(190,215,208,0.09)';
        c.fillRect(x + 0.4, 1, 0.4, 29);
      }
      // Door.
      fillRR(c, 4, 1, 26, 28.4, 0.3, lin(c, 0, 0, 0, 30, [
        [0, '#334043'],
        [0.5, '#253134'],
        [1, '#172124'],
      ]));
      c.fillStyle = 'rgba(190,215,208,0.05)';
      c.fillRect(5, 1.6, 24, 0.6);
      // Hinges.
      c.fillStyle = '#6f7f7c';
      c.fillRect(4.2, 4, 1, 2);
      c.fillRect(4.2, 22, 1, 2);
      // Latch.
      fillRR(c, 26.6, 13.4, 3, 1.6, 0.3, '#9aa9a4');
      c.fillStyle = '#0a1012';
      c.fillRect(26.8, 16.6, 1.4, 2.6);
      // Gap and floor shadow.
      c.fillStyle = 'rgba(0,0,0,0.5)';
      c.fillRect(4, 29, 26, 1.2);
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(0, 30.6, 34, 1.4);
    },
  },
  pipes: {
    w: 40,
    h: 18,
    draw: (c) => {
      // Horizontal main.
      c.fillStyle = lin(c, 0, 5, 0, 12, [
        [0, '#5a6769'],
        [0.25, '#3d4a4c'],
        [0.7, '#2a3538'],
        [1, '#151f21'],
      ]);
      c.fillRect(0, 6, 40, 4.6);
      c.fillStyle = 'rgba(220,235,230,0.13)';
      c.fillRect(0, 6.4, 40, 0.5);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, 10, 40, 0.6);
      // Flanges.
      for (const x of [8, 27]) {
        fillRR(c, x, 4.6, 2.4, 7.4, 0.3, lin(c, x, 0, x + 2.4, 0, [
          [0, '#5b6a6b'],
          [1, '#253133'],
        ]));
        c.fillStyle = '#121b1d';
        c.fillRect(x + 0.6, 5.6, 0.5, 5.4);
        c.fillRect(x + 1.4, 5.6, 0.5, 5.4);
      }
      // Vertical pipes.
      for (const x of [9.2, 28.2]) {
        c.fillStyle = lin(c, x, 0, x + 3, 0, [
          [0, '#4b5859'],
          [0.5, '#334043'],
          [1, '#192326'],
        ]);
        c.fillRect(x, 0, 2.2, 18);
        c.fillStyle = 'rgba(220,235,230,0.1)';
        c.fillRect(x + 0.3, 0, 0.4, 18);
      }
      // Valve wheel.
      c.strokeStyle = '#8b6a3f';
      c.lineWidth = 0.9;
      c.beginPath();
      c.arc(34.6, 12.6, 2.4, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(32.6, 12.6);
      c.lineTo(36.6, 12.6);
      c.moveTo(34.6, 10.6);
      c.lineTo(34.6, 14.6);
      c.stroke();
      ell(c, 34.6, 12.6, 0.6, 0.6, '#c9a05e');
    },
  },
  breaker: {
    w: 24,
    h: 32,
    draw: (c) => {
      shadow(c, 12, 31.2, 12.4, 0.9, 0.35);
      fillRR(c, 0, 0, 24, 32, 0.6, lin(c, 0, 0, 24, 0, [
        [0, '#354244'],
        [1, '#151f21'],
      ]));
      fillRR(c, 1.6, 1.6, 20.8, 28.8, 0.4, lin(c, 0, 0, 0, 32, [
        [0, '#263235'],
        [1, '#182225'],
      ]));
      for (let i = 0; i < 6; i++) {
        const x = 3.2 + (i % 2) * 9;
        const y = 4.4 + Math.floor(i / 2) * 7.8;
        fillRR(c, x, y, 8, 5.6, 0.3, lin(c, 0, y, 0, y + 6, [
          [0, '#3a4749'],
          [1, '#1a2427'],
        ]));
        c.fillStyle = '#161f22';
        c.fillRect(x + 1, y + 1, 6, 2.4);
        c.fillStyle = 'rgba(201,160,94,0.75)';
        c.fillRect(x + 3.2, y + 3.6, 1.4, 1.2);
      }
      // Warning sticker.
      fillRR(c, 17.2, 26, 3.6, 3.2, 0.2, '#c9a05e');
      c.fillStyle = '#2a2114';
      c.fillRect(18.6, 26.6, 0.8, 1.4);
      c.fillRect(18.6, 28.3, 0.8, 0.5);
      c.fillStyle = 'rgba(190,215,208,0.1)';
      c.fillRect(1.6, 1.8, 0.5, 28);
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(0, 30.2, 24, 1.6);
    },
  },
  trunk: {
    w: 56,
    h: 46,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 28, 45.2, 27, 1.4, 0.4);
      fillRR(c, 0, 0, 56, 46, 1, lin(c, 0, 0, 56, 46, [
        [0, '#334043'],
        [0.5, '#202b2e'],
        [1, '#121a1d'],
      ]));
      fillRR(c, 2, 2, 52, 42, 0.6, lin(c, 0, 0, 0, 46, [
        [0, '#283437'],
        [1, '#161f22'],
      ]));
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(3, 2, 50, 1);
      // Jack field.
      fillRR(c, 5, 4.4, 36, 34, 0.4, '#0e1618');
      for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 12; col++) {
          const x = 6.4 + col * 2.9;
          const y = 6 + row * 3.5;
          ell(c, x, y, 0.65, 0.65, '#1d282b');
          ell(c, x, y, 0.35, 0.35, r() > 0.82 ? '#c9a05e' : '#0a1012');
        }
      }
      // Patch cords.
      c.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = ['#8a3a2f', '#6d7f76', '#4b5f6a', '#8a6a3f'][Math.floor(r() * 4)];
        c.lineWidth = 0.55;
        c.beginPath();
        c.moveTo(7 + r() * 4, 7 + r() * 3);
        c.bezierCurveTo(18 + r() * 8, 4 + r() * 20, 26 + r() * 8, 4 + r() * 26, 38, 10 + r() * 22);
        c.stroke();
      }
      c.lineCap = 'butt';
      // Side module.
      fillRR(c, 43, 5, 8.6, 18, 0.4, lin(c, 43, 0, 52, 0, [
        [0, '#2e3a3d'],
        [1, '#161f22'],
      ]));
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i === 0 ? '#c2574c' : i === 1 ? '#8fbfa8' : '#3a4749';
        c.fillRect(44.4, 7 + i * 3.2, 0.9, 0.9);
        c.fillStyle = 'rgba(0,0,0,0.4)';
        c.fillRect(46, 7.2 + i * 3.2, 4.2, 0.3);
      }
      // Vent and feet.
      c.fillStyle = '#0b1214';
      c.fillRect(43, 26, 8.6, 3.4);
      for (let i = 0; i < 4; i++) {
        c.fillStyle = 'rgba(0,0,0,0.45)';
        c.fillRect(44, 26.6 + i * 0.7, 6.6, 0.25);
      }
      for (let i = 0; i < 5; i++) {
        c.fillStyle = '#151f21';
        c.fillRect(6 + i * 9.6, 40, 4.6, 1.6);
      }
      // Screws.
      for (const [x, y] of [[3.4, 3.4], [52.6, 3.4], [3.4, 42.6], [52.6, 42.6]]) {
        ell(c, x, y, 0.55, 0.55, '#59696b');
      }
    },
  },
  terminal: {
    w: 34,
    h: 30,
    draw: (c) => {
      shadow(c, 17, 29.2, 16.4, 1, 0.4);
      // CRT.
      fillRR(c, 4, 0, 26, 19, 1.2, lin(c, 0, 0, 34, 19, [
        [0, '#2d393c'],
        [0.5, '#1d282b'],
        [1, '#111a1d'],
      ]));
      fillRR(c, 5.2, 1.2, 23.6, 15.4, 0.8, lin(c, 0, 0, 0, 17, [
        [0, '#143033'],
        [1, '#071316'],
      ]));
      // Green terminal text.
      for (let i = 0; i < 6; i++) {
        c.fillStyle = `rgba(150,205,180,${0.2 + (i % 2) * 0.12})`;
        c.fillRect(7, 3.4 + i * 2, 3 + ((i * 7) % 15), 0.45);
      }
      c.fillStyle = 'rgba(150,205,180,0.08)';
      c.fillRect(5.2, 1.2, 23.6, 15.4);
      c.fillStyle = 'rgba(220,240,230,0.2)';
      c.fillRect(6, 2, 4, 0.4);
      // Keyboard.
      fillRR(c, 0, 19.4, 34, 7.4, 0.5, lin(c, 0, 19, 0, 27, [
        [0, '#2d393c'],
        [1, '#151f21'],
      ]));
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 11; i++) {
          c.fillStyle = 'rgba(70,84,86,0.75)';
          c.fillRect(2.4 + i * 2.7, 20.8 + row * 2, 1.9, 1.2);
        }
      }
      c.fillStyle = 'rgba(190,215,208,0.08)';
      c.fillRect(1, 19.6, 32, 0.4);
      // Feet.
      fillRR(c, 2.6, 27, 2.4, 2, 0.3, '#0e1618');
      fillRR(c, 29, 27, 2.4, 2, 0.3, '#0e1618');
    },
  },
  candle: {
    w: 8,
    h: 14,
    draw: (c) => {
      c.fillStyle = rad(c, 4, 5, 0.5, 6, [
        [0, 'rgba(240,200,120,0.35)'],
        [1, 'rgba(240,200,120,0)'],
      ]);
      c.fillRect(-2, 0, 12, 14);
      fillRR(c, 2.6, 5, 2.8, 8.4, 0.6, lin(c, 0, 5, 0, 14, [
        [0, '#e0d9c3'],
        [0.5, '#c8c0aa'],
        [1, '#a39d8b'],
      ]));
      c.fillStyle = 'rgba(255,255,255,0.25)';
      c.fillRect(2.9, 5.4, 0.6, 7.2);
      // Melted wax.
      ell(c, 4, 12.8, 2.4, 0.8, '#b8b09a');
      c.fillStyle = '#bfb7a0';
      c.fillRect(3.4, 5, 0.5, 2.2);
      // Wick and flame.
      c.strokeStyle = '#2a2520';
      c.lineWidth = 0.4;
      c.beginPath();
      c.moveTo(4, 5);
      c.lineTo(4, 3.6);
      c.stroke();
      ell(c, 4, 2.6, 0.9, 1.8, lin(c, 0, 0, 0, 5, [
        [0, '#fff3c4'],
        [0.5, '#f2c46a'],
        [1, '#c9762e'],
      ]));
      ell(c, 4, 3.2, 0.4, 0.9, '#fff6d8');
      // Holder shadow.
      ell(c, 4, 13.6, 3.2, 0.7, 'rgba(0,0,0,0.35)');
    },
  },
  papers2: {
    w: 22,
    h: 12,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 11, 11, 10.4, 1, 0.3);
      c.save();
      c.translate(9, 7);
      c.rotate(-0.12);
      fillRR(c, -7, -4, 14, 8, 0.2, '#a9a390');
      c.fillStyle = 'rgba(70,66,56,0.5)';
      c.fillRect(-5.6, -2.4, 10, 0.35);
      c.fillRect(-5.6, -1, 7, 0.35);
      c.restore();
      c.save();
      c.translate(13, 6);
      c.rotate(0.08);
      fillRR(c, -7, -4.4, 14, 8.4, 0.2, lin(c, 0, -4, 0, 4, [
        [0, '#d0c9b6'],
        [1, '#b5af9d'],
      ]));
      for (let i = 0; i < 4; i++) {
        c.fillStyle = 'rgba(70,66,56,0.45)';
        c.fillRect(-5.4, -3 + i * 1.4, 5 + r() * 5, 0.4);
      }
      c.restore();
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(4, 9.4, 10, 0.6);
    },
  },
  photo: {
    w: 12,
    h: 10,
    draw: (c) => {
      c.fillStyle = 'rgba(0,0,0,0.3)';
      c.fillRect(1, 1.4, 10, 8.6);
      fillRR(c, 0, 0, 12, 10, 0.3, lin(c, 0, 0, 12, 10, [
        [0, '#4a4238'],
        [1, '#241f1a'],
      ]));
      fillRR(c, 1.2, 1.2, 9.6, 7.6, 0.2, '#b7ae99');
      fillRR(c, 2.2, 2.2, 7.6, 5.6, 0.1, lin(c, 0, 2, 0, 8, [
        [0, '#8a7f68'],
        [1, '#5a5242'],
      ]));
      // Two silhouettes.
      ell(c, 4.4, 4.4, 0.9, 1, '#2f2a22');
      c.fillStyle = '#2f2a22';
      c.beginPath();
      c.moveTo(3.2, 7.4);
      c.quadraticCurveTo(4.4, 5.4, 5.6, 7.4);
      c.fill();
      ell(c, 7.4, 4.6, 0.8, 0.9, '#38322a');
      c.fillStyle = '#38322a';
      c.beginPath();
      c.moveTo(6.4, 7.4);
      c.quadraticCurveTo(7.4, 5.8, 8.4, 7.4);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fillRect(1.2, 1.2, 9.6, 0.4);
    },
  },
  cable: {
    w: 48,
    h: 10,
    draw: (c) => {
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(0, 5.2);
      c.bezierCurveTo(12, 13, 20, 1, 30, 7);
      c.bezierCurveTo(38, 11, 42, 3, 48, 6);
      c.stroke();
      c.strokeStyle = lin(c, 0, 0, 0, 10, [
        [0, '#1a2426'],
        [0.5, '#0b1113'],
        [1, '#05090a'],
      ]);
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(0, 4.6);
      c.bezierCurveTo(12, 12.4, 20, 0.4, 30, 6.4);
      c.bezierCurveTo(38, 10.4, 42, 2.4, 48, 5.4);
      c.stroke();
      c.strokeStyle = 'rgba(180,210,205,0.14)';
      c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(0, 4);
      c.bezierCurveTo(12, 11.8, 20, -0.2, 30, 5.8);
      c.bezierCurveTo(38, 9.8, 42, 1.8, 48, 4.8);
      c.stroke();
    },
  },
  glass: {
    w: 32,
    h: 40,
    draw: (c) => {
      fillRR(c, 0, 0, 32, 40, 0.6, lin(c, 0, 0, 32, 40, [
        [0, 'rgba(40,58,60,0.5)'],
        [1, 'rgba(16,26,28,0.55)'],
      ]));
      fillRR(c, 1.6, 1.6, 28.8, 36.8, 0.3, lin(c, 1, 1, 30, 39, [
        [0, 'rgba(150,180,178,0.08)'],
        [0.5, 'rgba(90,120,120,0.03)'],
        [1, 'rgba(150,180,178,0.07)'],
      ]));
      // Frame.
      c.strokeStyle = '#3b474a';
      c.lineWidth = 1;
      c.strokeRect(1.2, 1.2, 29.6, 37.6);
      c.strokeStyle = 'rgba(190,215,208,0.12)';
      c.lineWidth = 0.4;
      c.strokeRect(2, 2, 28, 36);
      // Reflections.
      c.fillStyle = 'rgba(180,210,205,0.08)';
      c.beginPath();
      c.moveTo(4, 36);
      c.lineTo(12, 3);
      c.lineTo(16, 3);
      c.lineTo(7, 36);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(180,210,205,0.05)';
      c.beginPath();
      c.moveTo(14, 38);
      c.lineTo(22, 6);
      c.lineTo(24, 6);
      c.lineTo(16, 38);
      c.closePath();
      c.fill();
      // Handle.
      fillRR(c, 27, 22, 2, 6, 0.5, '#8a9a95');
    },
  },
  corpse: {
    w: 42,
    h: 22,
    draw: (c, seed) => {
      const r = rng(seed);
      shadow(c, 21, 20.4, 20, 1.8, 0.55);
      // Dried pool under the body.
      ell(c, 22, 18.4, 17, 3.4, rad(c, 22, 18.4, 2, 17, [
        [0, 'rgba(58,8,8,0.85)'],
        [0.6, 'rgba(40,6,6,0.6)'],
        [1, 'rgba(26,4,4,0)'],
      ]));
      for (let i = 0; i < 14; i++) {
        ell(c, 10 + r() * 26, 16 + r() * 4, 0.3 + r() * 1.2, 0.2 + r() * 0.5, `rgba(70,9,8,${0.25 + r() * 0.5})`);
      }
      // Legs, twisted.
      c.save();
      c.translate(24, 16);
      c.rotate(0.16);
      fillRR(c, -1, -1.2, 12, 3.4, 1.6, lin(c, 0, -2, 0, 2, [
        [0, '#2d211c'],
        [0.6, '#1b1411'],
        [1, '#0d0a09'],
      ]));
      fillRR(c, 2, 1.4, 10, 2.6, 1.2, '#17100d');
      c.restore();
      c.save();
      c.translate(23, 13.6);
      c.rotate(-0.08);
      fillRR(c, -1, 0, 12, 3.2, 1.5, '#241a16');
      c.restore();
      // Torso: charred, ribs exposed on one side.
      fillRR(c, 8, 6.6, 20, 9.6, 3.4, lin(c, 8, 6, 28, 16, [
        [0, '#3a2a22'],
        [0.45, '#231813'],
        [1, '#0f0a08'],
      ]));
      c.strokeStyle = 'rgba(120,78,58,0.55)';
      c.lineWidth = 0.4;
      for (let i = 0; i < 4; i++) {
        const x = 12 + i * 3.6;
        c.beginPath();
        c.moveTo(x, 7.4);
        c.quadraticCurveTo(x + 1.4, 10.4, x - 0.4, 14.4);
        c.stroke();
      }
      // Exposed ribs and torn flesh.
      c.save();
      c.beginPath();
      c.rect(14, 8.2, 9.6, 5.6);
      c.clip();
      ell(c, 19, 11, 5.4, 3.6, '#3d0b09');
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = i % 2 ? '#b7a28b' : '#8a7864';
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(15 + i * 1.8, 8.4);
        c.quadraticCurveTo(16 + i * 1.8, 10.8, 15.2 + i * 1.8, 13.2);
        c.stroke();
      }
      c.restore();
      c.fillStyle = 'rgba(90,12,10,0.7)';
      c.fillRect(13.6, 13.4, 10.4, 0.7);
      // Arms. One reaches toward the viewer.
      fillRR(c, 4.4, 8, 9, 3, 1.4, '#241a15');
      ell(c, 4.4, 9.6, 1.8, 2.6, '#35251d');
      for (let i = 0; i < 3; i++) {
        c.strokeStyle = '#2b1e18';
        c.lineWidth = 0.5;
        c.beginPath();
        c.moveTo(3.4 + i * 0.7, 11.6);
        c.lineTo(2.2 + i * 0.9, 14.6 + i * 0.3);
        c.stroke();
      }
      fillRR(c, 22, 14.2, 9.4, 2.6, 1.2, '#1b1310');
      // Head, turned away, jaw open.
      ell(c, 10.4, 10, 5, 4.4, lin(c, 6, 6, 15, 14, [
        [0, '#4a3529'],
        [0.5, '#2c1e18'],
        [1, '#100b09'],
      ]));
      c.fillStyle = '#0a0605';
      c.beginPath();
      c.ellipse(8.2, 9.2, 1.5, 1.1, -0.2, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(6.4, 11.4, 1.6, 0.9, 0.25, 0, Math.PI * 2);
      c.fill();
      // Teeth.
      for (let i = 0; i < 4; i++) {
        c.fillStyle = i % 2 ? '#9c8a70' : '#74644f';
        c.fillRect(5.4 + i * 0.9, 10.8, 0.5, 0.8);
      }
      // Heat cracks still glowing.
      c.strokeStyle = 'rgba(214,92,38,0.5)';
      c.lineWidth = 0.3;
      for (let i = 0; i < 6; i++) {
        const x = 11 + r() * 15;
        const y = 8 + r() * 6;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r() - 0.5) * 2.4, y + 0.6 + r() * 1.2);
        c.stroke();
      }
      c.fillStyle = 'rgba(0,0,0,0.35)';
      c.fillRect(8, 15.8, 21, 0.9);
    },
  },
};

export function propTexture(kind: string): string {
  return `p_${kind}`;
}

export function propSize(kind: string): { w: number; h: number } {
  const d = props[kind];
  return d ? { w: d.w, h: d.h } : { w: 16, h: 16 };
}

// ── characters ──────────────────────────────────────────────────────────────

export interface PersonStyle {
  skin: string;
  skinShade: string;
  hair: string;
  hairStyle: 'short' | 'curly' | 'bob' | 'messy' | 'bald';
  coat: string;
  coatShade: string;
  shirt: string;
  pants: string;
  accent: string;
}

export const PERSON_STYLES: Record<string, PersonStyle> = {
  leo: {
    skin: '#c19b7e',
    skinShade: '#9c7760',
    hair: '#2a2320',
    hairStyle: 'short',
    coat: '#2f373a',
    coatShade: '#20282b',
    shirt: '#4d4d45',
    pants: '#262f32',
    accent: '#b6a37a',
  },
  ines: {
    skin: '#c9a184',
    skinShade: '#a17e64',
    hair: '#2e241f',
    hairStyle: 'curly',
    coat: '#44433c',
    coatShade: '#2f2e28',
    shirt: '#5f5548',
    pants: '#2b3134',
    accent: '#c09560',
  },
  sonia: {
    skin: '#c1a697',
    skinShade: '#9a7f71',
    hair: '#1c1918',
    hairStyle: 'bob',
    coat: '#262e32',
    coatShade: '#181f22',
    shirt: '#3b4143',
    pants: '#21282b',
    accent: '#8ba39d',
  },
  kessler: {
    skin: '#c4ab94',
    skinShade: '#9c846f',
    hair: '#7a766f',
    hairStyle: 'short',
    coat: '#303438',
    coatShade: '#202428',
    shirt: '#beb8a7',
    pants: '#272c2f',
    accent: '#7a6446',
  },
  ilya: {
    skin: '#b09e91',
    skinShade: '#8a7b70',
    hair: '#332e2a',
    hairStyle: 'messy',
    coat: '#3f3f38',
    coatShade: '#2b2b25',
    shirt: '#656154',
    pants: '#2d3030',
    accent: '#789085',
  },
  guard: {
    skin: '#ae9278',
    skinShade: '#88715b',
    hair: '#2f2b27',
    hairStyle: 'bald',
    coat: '#2e3539',
    coatShade: '#1e2427',
    shirt: '#41494c',
    pants: '#232a2d',
    accent: '#9a7d48',
  },
};

const DIRS = ['down', 'up', 'left', 'right'] as const;
export type Dir = (typeof DIRS)[number];

function drawPerson(c: Ctx, st: PersonStyle, dir: Dir, frame: number): void {
  const walk = frame === 1 || frame === 3;
  const step = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  const bob = frame === 1 ? -0.35 : frame === 3 ? 0.15 : 0;
  const y = bob;
  const outline = 'rgba(6,10,11,0.55)';
  const coatHi = shade(st.coat, 0.1);
  const coatLo = st.coatShade;
  const skinHi = shade(st.skin, 0.08);
  const side = dir === 'left' || dir === 'right';
  const flip = dir === 'left' ? -1 : 1;

  // Contact shadow.
  shadow(c, 8, 22.6, 4.6, 1.5, 0.42);

  // ── legs
  const legX = side ? [7.2, 8.8] : [6.2, 9.4];
  for (let i = 0; i < 2; i++) {
    const swing = walk ? (i === 0 ? step : -step) * (side ? 1.1 : 0.45) : 0;
    const lift = walk ? (i === 0 ? Math.max(0, step) : Math.max(0, -step)) * 0.45 : 0;
    const lx = legX[i] + swing + (side ? (dir === 'right' ? 0.2 : -0.2) : 0);
    const ly = 15.6 + y - lift;
    const lw = 1.9;
    const lh = 6.2 - lift * 0.5;
    fillRR(c, lx - lw / 2, ly, lw, lh, 0.7, lin(c, lx, ly, lx + lw, ly, [
      [0, shade(st.pants, -0.05)],
      [0.6, st.pants],
      [1, shade(st.pants, -0.22)],
    ]));
    // Shoe.
    fillRR(c, lx - lw / 2 - (side ? (dir === 'right' ? 0.3 : -0.15) : 0), ly + lh - 0.7, lw + (side ? 0.8 : 0.2), 1.4, 0.6, '#12181a');
  }

  // ── torso / jacket
  const ty = 8 + y;
  c.beginPath();
  c.moveTo(4.6, ty + 0.6);
  c.quadraticCurveTo(8, ty - 0.7, 11.4, ty + 0.6);
  c.lineTo(12.1, ty + 7.4);
  c.quadraticCurveTo(8, ty + 8.9, 3.9, ty + 7.4);
  c.closePath();
  c.fillStyle = lin(c, 4, ty, 12, ty + 8, [
    [0, coatHi],
    [0.55, st.coat],
    [1, coatLo],
  ]);
  c.fill();
  c.strokeStyle = outline;
  c.lineWidth = 0.4;
  c.stroke();

  // Shirt opening.
  if (dir !== 'up') {
    c.beginPath();
    c.moveTo(6.4, ty + 0.2);
    c.lineTo(8, ty + 2.4);
    c.lineTo(9.6, ty + 0.2);
    c.closePath();
    c.fillStyle = st.shirt;
    c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)';
    c.lineWidth = 0.3;
    c.beginPath();
    c.moveTo(8, ty + 2.2);
    c.lineTo(8, ty + 6.4);
    c.stroke();
  }
  // Collar.
  c.strokeStyle = shade(st.coat, 0.16);
  c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(6.2, ty + 0.4);
  c.lineTo(8, ty + 1.6);
  c.lineTo(9.8, ty + 0.4);
  c.stroke();

  // ── arms
  for (let i = 0; i < 2; i++) {
    const ax = i === 0 ? 4.5 : 11.5;
    const swing = walk ? (i === 0 ? -step : step) * (side ? 1.2 : 0.5) : 0;
    const ay = ty + 1.8 + y * 0;
    c.beginPath();
    c.moveTo(ax, ay);
    c.quadraticCurveTo(ax + (i === 0 ? -0.9 : 0.9) + swing, ay + 3.6, ax + swing, ay + 6.4);
    c.strokeStyle = coatLo;
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.stroke();
    c.strokeStyle = outline;
    c.lineWidth = 2.5;
    c.globalAlpha = 0.25;
    c.stroke();
    c.globalAlpha = 1;
    // Hand.
    ell(c, ax + swing, ay + 7.1, 0.8, 2.1, st.skinShade);
  }
  c.lineCap = 'butt';

  // ── head
  const hx = 8 + (side ? flip * 0.25 : 0);
  const hy = 5.2 + y;
  // Neck.
  fillRR(c, 7.1, 7.1 + y, 1.8, 1.6, 0.5, st.skinShade);
  ell(c, hx, hy, 3.25, 3.55, lin(c, hx - 3, hy - 3, hx + 3, hy + 3, [
    [0, skinHi],
    [0.6, st.skin],
    [1, st.skinShade],
  ]));
  // Ears.
  if (!side) {
    ell(c, 4.7, hy + 0.4, 0.55, 1.1, st.skinShade);
    ell(c, 11.3, hy + 0.4, 0.55, 1.1, st.skinShade);
  } else {
    ell(c, hx - flip * 3, hy + 0.4, 0.5, 1, st.skinShade);
  }
  // Hair.
  c.fillStyle = st.hair;
  if (st.hairStyle === 'bald') {
    c.fillStyle = 'rgba(255,255,255,0.08)';
    ell(c, hx - 0.6, hy - 1.4, 2.2, 1.4, 'rgba(255,255,255,0.1)');
  } else if (dir === 'up') {
    c.beginPath();
    c.ellipse(hx, hy - 0.2, 3.3, 3.5, 0, 0, Math.PI * 2);
    c.fill();
    if (st.hairStyle === 'curly') {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ell(c, hx + Math.cos(a) * 2.4, hy - 0.4 + Math.sin(a) * 2.4, 0.9, 0.9, st.hair);
      }
    }
  } else if (st.hairStyle === 'bob') {
    c.beginPath();
    c.moveTo(hx - 3.5, hy + 2.6);
    c.lineTo(hx - 3.5, hy - 0.6);
    c.quadraticCurveTo(hx, hy - 4.6, hx + 3.5, hy - 0.6);
    c.lineTo(hx + 3.5, hy + 2.6);
    c.quadraticCurveTo(hx + 3.1, hy - 0.6, hx, hy - 1.1);
    c.quadraticCurveTo(hx - 3.1, hy - 0.6, hx - 3.5, hy + 2.6);
    c.fill();
    ell(c, hx - 0.3, hy - 2.2, 2.4, 1.3, shade(st.hair, 0.08));
  } else if (st.hairStyle === 'curly') {
    c.beginPath();
    c.moveTo(hx - 3.4, hy + 0.8);
    c.quadraticCurveTo(hx - 3.8, hy - 3.6, hx, hy - 4);
    c.quadraticCurveTo(hx + 3.8, hy - 3.6, hx + 3.4, hy + 0.8);
    c.quadraticCurveTo(hx + 1.6, hy - 0.9, hx, hy - 0.7);
    c.quadraticCurveTo(hx - 1.6, hy - 0.9, hx - 3.4, hy + 0.8);
    c.fill();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI + (i / 4) * Math.PI;
      ell(c, hx + Math.cos(a) * 2.7, hy - 0.4 + Math.sin(a) * 2.2, 1, 1, st.hair);
    }
  } else if (st.hairStyle === 'messy') {
    c.beginPath();
    c.moveTo(hx - 3.4, hy + 0.4);
    c.quadraticCurveTo(hx - 3.8, hy - 3.8, hx - 0.4, hy - 4);
    c.lineTo(hx + 0.2, hy - 3);
    c.lineTo(hx + 1.1, hy - 4.1);
    c.lineTo(hx + 1.8, hy - 2.9);
    c.quadraticCurveTo(hx + 3.9, hy - 3.2, hx + 3.4, hy + 0.4);
    c.quadraticCurveTo(hx + 1.4, hy - 1.2, hx, hy - 1);
    c.quadraticCurveTo(hx - 1.4, hy - 1.2, hx - 3.4, hy + 0.4);
    c.fill();
  } else {
    c.beginPath();
    c.moveTo(hx - 3.4, hy + 0.2);
    c.quadraticCurveTo(hx - 3.6, hy - 3.9, hx + 0.2, hy - 4);
    c.quadraticCurveTo(hx + 3.7, hy - 3.7, hx + 3.4, hy + 0.2);
    c.quadraticCurveTo(hx + 1.8, hy - 1, hx, hy - 0.9);
    c.quadraticCurveTo(hx - 1.8, hy - 1, hx - 3.4, hy + 0.2);
    c.fill();
    // Sideburns.
    c.fillRect(hx - 3.3, hy - 0.6, 0.5, 1.6);
    c.fillRect(hx + 2.8, hy - 0.6, 0.5, 1.6);
  }

  // Face.
  if (dir !== 'up') {
    const eyeY = hy + 0.5;
    if (side) {
      const ex = hx + flip * 1.1;
      ell(c, ex, eyeY, 0.34, 0.4, '#1b1a18');
      // Nose profile.
      c.strokeStyle = 'rgba(110,80,62,0.55)';
      c.lineWidth = 0.35;
      c.beginPath();
      c.moveTo(hx + flip * 3.1, hy + 0.1);
      c.quadraticCurveTo(hx + flip * 3.7, hy + 0.7, hx + flip * 3.1, hy + 1);
      c.stroke();
      // Mouth.
      c.strokeStyle = 'rgba(90,55,48,0.45)';
      c.beginPath();
      c.moveTo(hx + flip * 1.9, hy + 2.2);
      c.lineTo(hx + flip * 2.8, hy + 2.2);
      c.stroke();
    } else {
      ell(c, hx - 1.25, eyeY, 0.32, 0.4, '#1b1a18');
      ell(c, hx + 1.25, eyeY, 0.32, 0.4, '#1b1a18');
      // Brows.
      c.strokeStyle = 'rgba(50,40,34,0.5)';
      c.lineWidth = 0.3;
      c.beginPath();
      c.moveTo(hx - 1.9, eyeY - 0.9);
      c.lineTo(hx - 0.7, eyeY - 1);
      c.moveTo(hx + 0.7, eyeY - 1);
      c.lineTo(hx + 1.9, eyeY - 0.9);
      c.stroke();
      // Nose and mouth.
      c.strokeStyle = 'rgba(110,80,62,0.4)';
      c.beginPath();
      c.moveTo(hx, hy + 1.1);
      c.lineTo(hx + 0.3, hy + 1.5);
      c.stroke();
      c.strokeStyle = 'rgba(90,55,48,0.4)';
      c.beginPath();
      c.moveTo(hx - 0.8, hy + 2.3);
      c.quadraticCurveTo(hx, hy + 2.6, hx + 0.8, hy + 2.3);
      c.stroke();
    }
  } else {
    // Back of the neck.
    c.fillStyle = st.skinShade;
    c.fillRect(7.1, 8.2 + y, 1.8, 1.2);
  }

  // Soft light from the room.
  c.globalCompositeOperation = 'soft-light';
  c.fillStyle = rad(c, 5, 5 + y, 1, 11, [
    [0, 'rgba(220,235,225,0.18)'],
    [1, 'rgba(220,235,225,0)'],
  ]);
  c.fillRect(0, 0, 16, 24);
  c.globalCompositeOperation = 'source-over';
}

// ── build ───────────────────────────────────────────────────────────────────

export function buildTextures(scene: Phaser.Scene): void {
  canvas(scene, 'floor_carpet', 64, 64, (c) => floorCarpet(c, 11));
  canvas(scene, 'wall_base', 64, 16, (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 16, [
      [0, '#1f2a2d'],
      [0.25, '#182225'],
      [1, '#0c1315'],
    ]);
    c.fillRect(0, 0, 64, 16);
    c.fillStyle = 'rgba(160,190,185,0.1)';
    c.fillRect(0, 0.4, 64, 0.6);
    c.fillStyle = 'rgba(0,0,0,0.5)';
    c.fillRect(0, 14.6, 64, 1.4);
    c.strokeStyle = 'rgba(0,0,0,0.3)';
    c.lineWidth = 0.4;
    for (let x = 16; x < 64; x += 16) {
      c.beginPath();
      c.moveTo(x, 1);
      c.lineTo(x, 15);
      c.stroke();
    }
  });
  canvas(scene, 'wall_side', 16, 48, (c) => {
    c.fillStyle = lin(c, 0, 0, 16, 0, [
      [0, '#1c272a'],
      [0.5, '#141d20'],
      [1, '#0b1214'],
    ]);
    c.fillRect(0, 0, 16, 48);
    c.fillStyle = 'rgba(160,190,185,0.08)';
    c.fillRect(0, 0, 0.7, 48);
    c.fillStyle = 'rgba(0,0,0,0.55)';
    c.fillRect(15.2, 0, 0.8, 48);
    for (let y = 0; y < 48; y += 16) {
      c.strokeStyle = 'rgba(0,0,0,0.28)';
      c.lineWidth = 0.4;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(16, y);
      c.stroke();
    }
    c.fillStyle = lin(c, 0, 44, 0, 48, [
      [0, '#1a2427'],
      [1, '#080d0f'],
    ]);
    c.fillRect(0, 44, 16, 4);
  });
  canvas(scene, 'floor_tile', 64, 64, (c) => floorTile(c, 22));
  canvas(scene, 'floor_concrete', 64, 64, (c) => floorConcrete(c, 33));
  canvas(scene, 'floor_wood', 64, 64, (c) => floorWood(c, 44));
  canvas(scene, 'wall', 64, 48, (c) => wallPanel(c, 77, 1));
  canvas(scene, 'wall_old', 64, 48, (c) => wallPanel(c, 91, 5));
  canvas(scene, 'window', 48, 36, (c) => windowCity(c, 5));
  canvas(scene, 'window_broken', 48, 36, (c) => windowCity(c, 5, true));
  canvas(scene, 'door', 20, 34, (c) => door(c, true));
  canvas(scene, 'door_plain', 20, 34, (c) => door(c, false));

  for (const [kind, def] of Object.entries(props)) {
    canvas(scene, propTexture(kind), def.w, def.h, (c) => def.draw(c, kind.length * 137 + 7));
  }

  for (const [id, st] of Object.entries(PERSON_STYLES)) {
    for (const dir of DIRS) {
      for (let f = 0; f < 4; f++) {
        canvas(scene, `ch_${id}_${dir}_${f}`, 16, 24, (c) => drawPerson(c, st, dir, f));
      }
    }
  }

  // Light sprite used to erase darkness.
  canvas(scene, 'light', 128, 128, (c) => {
    c.fillStyle = rad(c, 64, 64, 2, 64, [
      [0, 'rgba(255,255,255,1)'],
      [0.42, 'rgba(255,255,255,0.8)'],
      [0.75, 'rgba(255,255,255,0.28)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    c.fillRect(0, 0, 128, 128);
  });
  canvas(scene, 'glow', 32, 32, (c) => {
    c.fillStyle = rad(c, 16, 16, 0.5, 16, [
      [0, 'rgba(232,190,120,0.6)'],
      [0.5, 'rgba(232,190,120,0.2)'],
      [1, 'rgba(232,190,120,0)'],
    ]);
    c.fillRect(0, 0, 32, 32);
  });
  canvas(scene, 'marker', 12, 14, (c) => {
    c.fillStyle = rad(c, 6, 7, 1, 7, [
      [0, 'rgba(232,190,120,0.3)'],
      [1, 'rgba(232,190,120,0)'],
    ]);
    c.fillRect(0, 0, 12, 14);
    fillRR(c, 4.4, 0.4, 3.2, 2.4, 1.2, '#e8c07c');
    c.beginPath();
    c.moveTo(4.4, 3);
    c.lineTo(7.6, 3);
    c.lineTo(6, 9);
    c.lineTo(4.4, 3);
    c.closePath();
    c.fillStyle = 'rgba(232,192,124,0.7)';
    c.fill();
    ell(c, 6, 9.4, 0.9, 0.9, '#a37c47');
  });
  canvas(scene, 'dust', 4, 4, (c) => {
    c.fillStyle = rad(c, 2, 2, 0.2, 2, [
      [0, 'rgba(210,225,218,0.7)'],
      [1, 'rgba(210,225,218,0)'],
    ]);
    c.fillRect(0, 0, 4, 4);
  });
  canvas(scene, 'rain', 16, 32, (c) => {
    c.strokeStyle = 'rgba(200,225,225,0.5)';
    c.lineWidth = 0.35;
    for (let i = 0; i < 4; i++) {
      const x = i * 4 + 1;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x - 3, 32);
      c.stroke();
    }
  });
  canvas(scene, 'scan', 8, 8, (c) => {
    c.fillStyle = 'rgba(255,255,255,0.4)';
    c.fillRect(0, 0, 8, 0.5);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(0, 3, 8, 0.4);
  });
  canvas(scene, 'shaft', 32, 96, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 96);
    g.addColorStop(0, 'rgba(210,230,225,0.22)');
    g.addColorStop(0.55, 'rgba(210,230,225,0.08)');
    g.addColorStop(1, 'rgba(210,230,225,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(10, 0);
    c.lineTo(22, 0);
    c.lineTo(32, 96);
    c.lineTo(0, 96);
    c.closePath();
    c.fill();
  });

  // ── v3 horror textures ───────────────────────────────────────────────────
  // Blood is drawn once at boot and reused as flat decals. The palette stays
  // dark and brown-red so it reads as dried blood, not paint.
  canvas(scene, 'blood_decal', 28, 18, (c) => {
    const r = rng(4711);
    ell(c, 14, 9.6, 9.6, 4.2, rad(c, 14, 9.6, 1, 11, [
      [0, 'rgba(74,10,8,0.92)'],
      [0.55, 'rgba(55,7,6,0.72)'],
      [1, 'rgba(32,4,4,0)'],
    ]));
    // Irregular smeared edge.
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = 6.2 + r() * 4.6;
      const x = 14 + Math.cos(a) * d;
      const y = 9.4 + Math.sin(a) * d * 0.52;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.fillStyle = 'rgba(61,8,7,0.55)';
    c.fill();
    // Spatter and drag marks.
    for (let i = 0; i < 22; i++) {
      const x = 3 + r() * 23;
      const y = 4 + r() * 11;
      ell(c, x, y, 0.25 + r() * 1.5, 0.18 + r() * 0.55, `rgba(${45 + Math.floor(r() * 45)},6,5,${0.3 + r() * 0.55})`);
    }
    c.strokeStyle = 'rgba(38,5,4,0.5)';
    c.lineWidth = 0.5;
    for (let i = 0; i < 6; i++) {
      const x = 8 + r() * 13;
      c.beginPath();
      c.moveTo(x, 8);
      c.quadraticCurveTo(x + 2, 11, x + 5 + r() * 3, 12.4);
      c.stroke();
    }
    // Wet highlight.
    ell(c, 11.6, 7.8, 2.4, 0.8, 'rgba(150,50,40,0.18)');
  });

  canvas(scene, 'blood_pool', 44, 26, (c) => {
    const r = rng(9021);
    ell(c, 22, 14, 18, 7.4, rad(c, 22, 14, 1, 18, [
      [0, 'rgba(63,8,7,0.98)'],
      [0.5, 'rgba(44,6,5,0.88)'],
      [0.85, 'rgba(29,4,4,0.5)'],
      [1, 'rgba(20,3,3,0)'],
    ]));
    // Clotted rim.
    c.beginPath();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const d = 12 + r() * 6;
      const x = 22 + Math.cos(a) * d;
      const y = 13 + Math.sin(a) * d * 0.44;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.closePath();
    c.strokeStyle = 'rgba(96,20,14,0.4)';
    c.lineWidth = 0.7;
    c.stroke();
    ell(c, 16, 10.6, 5.6, 1.5, 'rgba(140,48,36,0.16)');
    ell(c, 27, 16.8, 3.2, 0.8, 'rgba(8,1,1,0.35)');
    for (let i = 0; i < 16; i++) {
      ell(c, 4 + r() * 36, 3 + r() * 20, 0.2 + r() * 0.9, 0.15 + r() * 0.35, `rgba(50,7,6,${0.25 + r() * 0.45})`);
    }
  });

  canvas(scene, 'blood_hand', 12, 16, (c) => {
    c.save();
    c.translate(6, 9);
    c.rotate(-0.18);
    // Palm.
    ell(c, 0, 1.4, 3.4, 4.1, 'rgba(69,10,8,0.9)');
    // Fingers.
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(-2.1 + i * 1.4, -2.6);
      c.rotate((i - 1.5) * 0.11);
      fillRR(c, -0.38, -3.4, 0.78, 5, 0.35, 'rgba(72,11,8,0.88)');
      c.restore();
    }
    // Thumb.
    c.save();
    c.translate(-3, 1);
    c.rotate(0.8);
    fillRR(c, -0.4, -2.2, 0.8, 3.8, 0.35, 'rgba(72,11,8,0.86)');
    c.restore();
    // Palm creases and drag.
    c.strokeStyle = 'rgba(32,4,4,0.55)';
    c.lineWidth = 0.28;
    c.beginPath();
    c.moveTo(-2.2, 0.4);
    c.quadraticCurveTo(0, 2.6, 2.2, 0.2);
    c.stroke();
    c.fillStyle = 'rgba(60,9,7,0.35)';
    c.beginPath();
    c.moveTo(0.4, 4.6);
    c.lineTo(1.4, 7.6);
    c.lineTo(3.2, 7.2);
    c.lineTo(2.2, 4.2);
    c.closePath();
    c.fill();
    c.restore();
  });

  const drawEntity = (tilt: number): void => {
    canvas(scene, `entity_idle_${tilt ? 1 : 0}`, 18, 34, (c) => {
      shadow(c, 9, 33, 5.4, 1.2, 0.5);
      const skin = '#b9b4a8';
      const skinLo = '#77736b';
      // Long thin legs.
      for (const x of [7, 10.6]) {
        fillRR(c, x, 20, 1.9, 12.4, 0.6, lin(c, x, 20, x + 2, 33, [
          [0, skin],
          [1, skinLo],
        ]));
      }
      // Torso, emaciated.
      c.beginPath();
      c.moveTo(5.6, 10);
      c.quadraticCurveTo(9, 8.4, 12.4, 10);
      c.lineTo(12.9, 19.6);
      c.quadraticCurveTo(9, 21, 5.1, 19.6);
      c.closePath();
      c.fillStyle = lin(c, 5, 9, 13, 21, [
        [0, '#c9c4b7'],
        [0.55, skin],
        [1, '#5f5b54'],
      ]);
      c.fill();
      // Ribs.
      c.strokeStyle = 'rgba(92,86,78,0.6)';
      c.lineWidth = 0.32;
      for (let i = 0; i < 5; i++) {
        c.beginPath();
        c.moveTo(6.2, 12.4 + i * 1.45);
        c.quadraticCurveTo(9, 13.2 + i * 1.45, 11.8, 12.5 + i * 1.45);
        c.stroke();
      }
      // Arms, too long.
      c.lineCap = 'round';
      c.strokeStyle = skinLo;
      c.lineWidth = 1.7;
      c.beginPath();
      c.moveTo(5.4, 11);
      c.quadraticCurveTo(2.2, 17, 2.8, 25.4);
      c.stroke();
      c.beginPath();
      c.moveTo(12.6, 11);
      c.quadraticCurveTo(tilt ? 16.4 : 15.6, 16.4, tilt ? 15.2 : 15.8, tilt ? 21.4 : 25.2);
      c.stroke();
      c.strokeStyle = skin;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(5.6, 11);
      c.quadraticCurveTo(3, 17, 3.1, 25);
      c.stroke();
      c.beginPath();
      c.moveTo(12.4, 11);
      c.quadraticCurveTo(tilt ? 16 : 15.2, 16.4, tilt ? 14.9 : 15.4, tilt ? 21.2 : 24.8);
      c.stroke();
      // Fingers.
      c.strokeStyle = '#9d978b';
      c.lineWidth = 0.4;
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.moveTo(2.6 + i * 0.5, 25);
        c.lineTo(2.2 + i * 0.6, 28.4 + i * 0.3);
        c.stroke();
      }
      c.lineCap = 'butt';
      // Neck and head.
      fillRR(c, 8, 8, 2, 2.6, 0.5, '#8f8a7f');
      c.save();
      c.translate(9, 5.2);
      c.rotate(tilt * 0.12);
      ell(c, 0, 0, 3.4, 4.4, lin(c, -3, -4, 3, 5, [
        [0, '#d4cfc1'],
        [0.6, '#b5b0a4'],
        [1, '#6d6961'],
      ]));
      // Jaw hanging open.
      c.fillStyle = '#0a0807';
      c.beginPath();
      c.ellipse(0, 2.5, 1.8, 1.5, 0, 0, Math.PI * 2);
      c.fill();
      // Hollow eyes.
      c.fillStyle = '#050404';
      c.beginPath();
      c.ellipse(-1.2, -0.7, 0.85, 1.15, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(1.2, -0.7, 0.85, 1.15, 0, 0, Math.PI * 2);
      c.fill();
      // Blood at the mouth.
      c.strokeStyle = 'rgba(76,10,8,0.8)';
      c.lineWidth = 0.4;
      c.beginPath();
      c.moveTo(0.4, 3.6);
      c.lineTo(0.8, 6.4);
      c.stroke();
      c.restore();
      // Cold halo.
      c.fillStyle = rad(c, 9, 16, 2, 12, [
        [0, 'rgba(180,200,190,0.08)'],
        [1, 'rgba(180,200,190,0)'],
      ]);
      c.fillRect(0, 0, 18, 34);
    });
  };
  drawEntity(0);
  drawEntity(1);

  canvas(scene, 'wall_scrawl', 34, 20, (c) => {
    // Dark grime patch under the writing.
    ell(c, 17, 10, 16, 8, rad(c, 17, 10, 2, 16, [
      [0, 'rgba(8,10,10,0.42)'],
      [1, 'rgba(8,10,10,0)'],
    ]));
    c.font = '700 3.4px "Courier New", monospace';
    c.textAlign = 'center';
    const lines = ['NE RACCROCHEZ', 'PAS'];
    for (let li = 0; li < lines.length; li++) {
      const text = lines[li];
      for (let pass = 0; pass < 3; pass++) {
        c.fillStyle = pass === 0 ? 'rgba(58,10,8,0.55)' : pass === 1 ? 'rgba(26,6,5,0.7)' : 'rgba(120,42,32,0.18)';
        for (let i = 0; i < text.length; i++) {
          const jx = (Math.sin(i * 12.9898 + li * 78.233 + pass * 3.7) * 43758.5453) % 1;
          c.fillText(text[i], 17 + (i - text.length / 2) * 2.25 + jx * 0.5, 6.6 + li * 4.6 + jx * 0.35);
        }
      }
    }
    // Scratches through the paint.
    c.strokeStyle = 'rgba(150,140,120,0.16)';
    c.lineWidth = 0.22;
    for (let i = 0; i < 9; i++) {
      const y = 4.4 + i * 1.5;
      c.beginPath();
      c.moveTo(4 + (i % 3) * 4, y);
      c.lineTo(28 - (i % 4) * 3, y + (i % 2 ? 0.5 : -0.4));
      c.stroke();
    }
  });

  canvas(scene, 'fire_glow', 32, 32, (c) => {
    c.fillStyle = rad(c, 16, 16, 0.5, 16, [
      [0, 'rgba(255,206,120,0.7)'],
      [0.25, 'rgba(240,120,40,0.42)'],
      [0.6, 'rgba(160,40,16,0.16)'],
      [1, 'rgba(80,10,4,0)'],
    ]);
    c.fillRect(0, 0, 32, 32);
  });

  canvas(scene, 'tape', 30, 6, (c) => {
    c.save();
    fillRR(c, 0, 0.6, 30, 4.8, 0.2, 'rgba(188,158,58,0.9)');
    rrPath(c, 0, 0.6, 30, 4.8, 0.2);
    c.clip();
    c.fillStyle = 'rgba(22,20,16,0.82)';
    for (let x = -6; x < 34; x += 5.5) {
      c.beginPath();
      c.moveTo(x, 6);
      c.lineTo(x + 2.8, 0);
      c.lineTo(x + 5.2, 0);
      c.lineTo(x + 2.4, 6);
      c.closePath();
      c.fill();
    }
    c.restore();
    // Torn ends.
    c.fillStyle = 'rgba(8,10,10,0.9)';
    c.beginPath();
    c.moveTo(0, 0.6);
    c.lineTo(1.6, 1.4);
    c.lineTo(0.5, 2.6);
    c.lineTo(1.8, 3.4);
    c.lineTo(0.4, 4.4);
    c.lineTo(0, 4.4);
    c.closePath();
    c.fill();
    c.beginPath();
    c.moveTo(30, 1);
    c.lineTo(28.4, 2);
    c.lineTo(29.6, 3.2);
    c.lineTo(28.2, 4);
    c.lineTo(30, 4.6);
    c.closePath();
    c.fill();
  });
}

export { vignette };
