/**
 * Procedural texture atlas for the 3D engine.
 *
 * Every surface in the game is generated at runtime on canvases: albedo and a
 * tangent-space normal map derived from a height field. The two 2048 × 2048
 * atlases hold 7 × 7 cells of 256 px with a 4 px wrap gutter around each cell
 * so mipmaps never bleed between materials.
 */
import { ROOMS } from './rooms';

export const ATLAS_SIZE = 2048;
const GRID = 7;
const CELL = 256;
const PAD = 4;
const STRIDE = CELL + PAD * 2;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');
  return { canvas, ctx };
}

function clamp255(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

// ── periodic noise ──────────────────────────────────────────────────────────

function hash(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function vnoise(x: number, y: number, px: number, py: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px;
  const x1 = (x0 + 1) % px;
  const y0 = ((yi % py) + py) % py;
  const y1 = (y0 + 1) % py;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(u: number, v: number, fx: number, fy: number, oct: number, seed: number): number {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  let x = fx;
  let y = fy;
  for (let i = 0; i < oct; i++) {
    sum += vnoise(u * x, v * y, x, y, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    x *= 2;
    y *= 2;
  }
  return sum / norm;
}

type Pixel = [number, number, number, number];

interface Painted {
  canvas: HTMLCanvasElement;
  height?: Float32Array;
}

function paint(fn: (u: number, v: number, x: number, y: number) => Pixel): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  const img = ctx.createImageData(CELL, CELL);
  const d = img.data;
  const height = new Float32Array(CELL * CELL);
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const [r, g, b, h] = fn(x / CELL, y / CELL, x, y);
      const i = (y * CELL + x) * 4;
      d[i] = clamp255(r);
      d[i + 1] = clamp255(g);
      d[i + 2] = clamp255(b);
      d[i + 3] = 255;
      height[y * CELL + x] = h;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { canvas, height };
}

function flat(hex: string, noise = 0, seed = 1): Painted {
  const c = parseInt(hex.slice(1), 16);
  const r0 = (c >> 16) & 255;
  const g0 = (c >> 8) & 255;
  const b0 = c & 255;
  return paint((u, v, x, y) => {
    const n = noise ? (hash(x, y, seed) - 0.5) * noise : 0;
    const m = noise ? (fbm(u, v, 6, 6, 2, seed + 9) - 0.5) * noise * 1.4 : 0;
    return [r0 + n + m, g0 + n + m, b0 + n + m, 0.5 + n / 255];
  });
}

/** Tangent-space normal map from a seamless height field. */
function normalFromHeight(height: Float32Array, strength: number): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(CELL);
  const img = ctx.createImageData(CELL, CELL);
  const d = img.data;
  const at = (x: number, y: number): number => height[((y + CELL) % CELL) * CELL + ((x + CELL) % CELL)];
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * CELL + x) * 4;
      d[i] = clamp255((nx / len) * 127.5 + 127.5);
      d[i + 1] = clamp255((ny / len) * 127.5 + 127.5);
      d[i + 2] = clamp255((nz / len) * 127.5 + 127.5);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

// ── surface generators ───────────────────────────────────────────────────────

function genCarpet(): Painted {
  return paint((u, v, x, y) => {
    const mott = fbm(u, v, 3, 3, 3, 11);
    const fine = fbm(u, v, 80, 80, 2, 23);
    const fibre = hash(x, y, 5);
    let r = 40 + mott * 18 + (fine - 0.5) * 24 + (fibre - 0.5) * 20;
    let g = 45 + mott * 18 + (fine - 0.5) * 22 + (fibre - 0.5) * 18;
    let b = 53 + mott * 20 + (fine - 0.5) * 20 + (fibre - 0.5) * 18;
    const stain = Math.max(0, fbm(u, v, 2, 2, 3, 71) - 0.6) * 2.4;
    r *= 1 - stain * 0.5;
    g *= 1 - stain * 0.46;
    b *= 1 - stain * 0.38;
    return [r, g, b, 0.5 + (fine - 0.5) * 0.7 + (fibre - 0.5) * 0.5];
  });
}

function genFloorTile(): Painted {
  return paint((u, v) => {
    const n = 4;
    const gx = u * n;
    const gy = v * n;
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    const fx = gx - tx;
    const fy = gy - ty;
    const grout = fx < 0.04 || fx > 0.96 || fy < 0.04 || fy > 0.96 ? 1 : 0;
    const tone = 0.9 + hash(tx, ty, 31) * 0.18;
    const warm = (hash(tx, ty, 47) - 0.5) * 14;
    const dirt = fbm(u, v, 3, 3, 3, 13);
    const fine = fbm(u, v, 64, 64, 2, 19);
    const edgeDirt = Math.max(0, 0.08 - Math.min(fx, 1 - fx, fy, 1 - fy)) * 8;
    let r = (158 + warm) * tone;
    let g = (155 + warm * 0.6) * tone;
    let b = (142 - warm * 0.4) * tone;
    const scuff = Math.max(0, fbm(u, v, 5, 5, 2, 87) - 0.55) * 1.6;
    r = r * (0.8 + dirt * 0.32) + (fine - 0.5) * 14 - scuff * 55;
    g = g * (0.8 + dirt * 0.32) + (fine - 0.5) * 14 - scuff * 55;
    b = b * (0.8 + dirt * 0.32) + (fine - 0.5) * 12 - scuff * 50;
    r -= edgeDirt * 90;
    g -= edgeDirt * 88;
    b -= edgeDirt * 82;
    if (grout) {
      const gv = 62 + dirt * 22;
      return [gv, gv - 2, gv - 6, 0.1];
    }
    return [r, g, b, 0.55 + (fine - 0.5) * 0.25];
  });
}

function genConcrete(seed: number, base: number): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 2, 2, 4, seed);
    const mid = fbm(u, v, 12, 12, 3, seed + 31);
    const fine = fbm(u, v, 90, 90, 2, seed + 57);
    const stain = Math.max(0, fbm(u, v, 3, 3, 3, seed + 91) - 0.58) * 1.9;
    const ridge = 1 - Math.abs(fbm(u, v, 5, 5, 3, seed + 7) * 2 - 1);
    const crack = ridge > 0.992 ? (ridge - 0.992) / 0.008 : 0;
    let l = base * (0.72 + big * 0.4 + (mid - 0.5) * 0.28 + (fine - 0.5) * 0.12);
    l *= 1 - stain * 0.28;
    l *= 1 - crack * 0.3;
    const r = l * 1.01;
    const g = l * 1.0;
    const b = l * 0.97;
    const h = 0.5 + (mid - 0.5) * 0.35 + (fine - 0.5) * 0.3 - crack * 0.28;
    return [r, g, b, h];
  });
}

/** Poured-concrete wall: formwork joints, tie holes, damp stains, hairline cracks. */
function genWallConcrete(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 2, 2, 4, 151);
    const mid = fbm(u, v, 10, 10, 3, 182);
    const fine = fbm(u, v, 90, 90, 2, 208);
    const damp = Math.max(0, fbm(u, v, 3, 5, 3, 245) - 0.54) * 1.9;
    const streak = Math.max(0, fbm(u, v, 24, 2, 3, 263) - 0.58) * 1.6;
    const ridge = 1 - Math.abs(fbm(u, v, 6, 6, 3, 158) * 2 - 1);
    const crack = ridge > 0.991 ? (ridge - 0.991) / 0.009 : 0;
    // Formwork: 3 panels high, 2 per texture width (one per metre on the wall).
    const vf = (v * 3) % 1;
    const uf = (u * 2) % 1;
    const hJoint = vf < 0.014 || vf > 0.986 ? 1 : 0;
    const vJoint = Math.abs(uf - 0.5) < 0.006 ? 1 : 0;
    const tu = ((uf * 2) % 1) - 0.5;
    const tv = (((v + 1 / 6) * 3) % 1) - 0.5;
    const tieD = Math.hypot(tu * 0.5, tv * 0.9);
    const tie = tieD < 0.024 ? 1 - tieD / 0.024 : 0;
    let l = 92 * (0.7 + big * 0.42 + (mid - 0.5) * 0.26 + (fine - 0.5) * 0.13);
    l *= 1 - damp * 0.24 - streak * 0.2;
    l *= 1 - crack * 0.32 - hJoint * 0.16 - vJoint * 0.1 - tie * 0.5;
    l *= 0.86 + v * 0.14;
    const h =
      0.5 +
      (mid - 0.5) * 0.3 +
      (fine - 0.5) * 0.26 -
      crack * 0.28 -
      hJoint * 0.22 -
      vJoint * 0.14 -
      tie * 0.42;
    return [l * 1.01, l, l * 0.97, h];
  });
}

function genWoodFloor(): Painted {
  return paint((u, v) => {
    const planks = 6;
    const pu = u * planks;
    const pi = Math.floor(pu);
    const fx = pu - pi;
    const gap = fx < 0.028 || fx > 0.972;
    const off = hash(pi, 3, 5);
    const grain = fbm(u + off, v * 0.25, 24, 3, 3, 29 + pi);
    const rings = 0.5 + 0.5 * Math.sin((u * 46 + grain * 8 + off * 12) * Math.PI);
    const tone = 0.82 + hash(pi, 0, 9) * 0.3;
    const seg = Math.floor(v * 2 + off * 2);
    const joint = Math.abs(((v * 2 + off * 2) % 1) - 0.5) > 0.49 ? 1 : 0;
    const wear = fbm(u, v, 2, 2, 2, 77);
    let r = 92 * tone + rings * 18 + (grain - 0.5) * 22;
    let g = 64 * tone + rings * 12 + (grain - 0.5) * 16;
    let b = 42 * tone + rings * 7 + (grain - 0.5) * 11;
    const shade = (0.82 + wear * 0.3) * (1 - (seg % 2) * 0.06) * (1 - joint * 0.25);
    r *= shade;
    g *= shade;
    b *= shade;
    if (gap) {
      return [26, 18, 12, 0.05];
    }
    return [r, g, b, 0.55 + (rings - 0.5) * 0.18 + (grain - 0.5) * 0.2];
  });
}

function genWallPlaster(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 2, 2, 3, 211);
    const roll = fbm(u, v, 40, 40, 2, 217);
    const streak = fbm(u, v, 14, 2, 3, 223);
    const stain = Math.max(0, streak - 0.6) * 1.7;
    const ridge = 1 - Math.abs(fbm(u, v, 6, 6, 3, 233) * 2 - 1);
    const crack = ridge > 0.991 ? (ridge - 0.991) / 0.009 : 0;
    let r = 126 + (big - 0.5) * 20 + (roll - 0.5) * 10;
    let g = 132 + (big - 0.5) * 20 + (roll - 0.5) * 10;
    let b = 120 + (big - 0.5) * 18 + (roll - 0.5) * 10;
    r *= 1 - stain * 0.2;
    g *= 1 - stain * 0.19;
    b *= 1 - stain * 0.22;
    r *= 1 - crack * 0.28;
    g *= 1 - crack * 0.28;
    b *= 1 - crack * 0.28;
    const scuff = Math.max(0, fbm(u, v, 3, 12, 2, 241) - 0.62) * 1.5;
    r -= scuff * 26;
    g -= scuff * 26;
    b -= scuff * 23;
    return [r, g, b, 0.5 + (roll - 0.5) * 0.35 - crack * 0.22];
  });
}

function genWallInstitutional(old: boolean): Painted {
  const seed = old ? 401 : 307;
  return paint((u, v) => {
    const big = fbm(u, v, 2, 2, 3, seed);
    const fine = fbm(u, v, 44, 44, 2, seed + 11);
    const streak = fbm(u, v, 16, 2, 3, seed + 19);
    const stain = Math.max(0, streak - 0.56) * 1.9;
    const scuff = Math.max(0, fbm(u, v, 4, 9, 2, seed + 29) - 0.62) * 1.7;
    const trim = Math.abs(v - 0.6) < 0.012;
    const lower = v > 0.6;
    let r: number;
    let g: number;
    let b: number;
    let h = 0.5 + (fine - 0.5) * 0.25;
    if (lower) {
      const grime = fbm(u, v, 5, 5, 2, seed + 41);
      r = 48 + big * 14 + (fine - 0.5) * 10 + grime * 8;
      g = 68 + big * 15 + (fine - 0.5) * 10 + grime * 8;
      b = 61 + big * 14 + (fine - 0.5) * 10 + grime * 7;
      r += scuff * 34;
      g += scuff * 36;
      b += scuff * 33;
      h += 0.08;
    } else {
      const grime = fbm(u, v, 4, 4, 2, seed + 53);
      r = 140 + (big - 0.5) * 18 + (fine - 0.5) * 9;
      g = 138 + (big - 0.5) * 18 + (fine - 0.5) * 9;
      b = 122 + (big - 0.5) * 16 + (fine - 0.5) * 9;
      r *= 1 - stain * 0.16;
      g *= 1 - stain * 0.16;
      b *= 1 - stain * 0.18;
      r -= scuff * 30;
      g -= scuff * 30;
      b -= scuff * 26;
      void grime;
    }
    if (trim) {
      return [30, 42, 38, 0.66];
    }
    if (old) {
      // Damp and mold creep in from the ceiling and the floor, not mid-wall.
      const edge = Math.min(1, Math.max(0, Math.abs(v - 0.5) * 2 - 0.55) * 1.8);
      const mold = Math.max(0, fbm(u, v, 4, 4, 3, seed + 73) - 0.58) * 2.2 * edge;
      r *= 1 - mold * 0.3;
      g *= 1 - mold * 0.24;
      b *= 1 - mold * 0.27;
      const peel = fbm(u, v, 5, 5, 3, seed + 67);
      if (peel > 0.7) {
        const t = Math.min(1, (peel - 0.7) * 7) * 0.55;
        r = r * (1 - t) + 88 * t;
        g = g * (1 - t) + 82 * t;
        b = b * (1 - t) + 72 * t;
        h -= 0.18 * t;
      }
      const ridge = 1 - Math.abs(fbm(u, v, 6, 6, 3, seed + 79) * 2 - 1);
      if (ridge > 0.992) {
        const c = ((ridge - 0.992) / 0.008) * 0.32;
        r *= 1 - c;
        g *= 1 - c;
        b *= 1 - c;
        h -= 0.2 * c;
      }
    }
    return [r, g, b, h];
  });
}

function genAcousticCeiling(): Painted {
  return paint((u, v, x, y) => {
    const n = 4;
    const gx = u * n;
    const gy = v * n;
    const fx = gx - Math.floor(gx);
    const fy = gy - Math.floor(gy);
    const grid = fx < 0.035 || fx > 0.965 || fy < 0.035 || fy > 0.965;
    const tile = hash(Math.floor(gx), Math.floor(gy), 61);
    const hole = hash(x, y, 67) > 0.86 ? 1 : 0;
    const stainN = Math.max(0, fbm(u, v, 2, 2, 3, 73) - 0.55) * 2.2;
    const fine = fbm(u, v, 70, 70, 2, 79);
    let r = 150 + (tile - 0.5) * 16 + (fine - 0.5) * 14;
    let g = 148 + (tile - 0.5) * 15 + (fine - 0.5) * 14;
    let b = 137 + (tile - 0.5) * 14 + (fine - 0.5) * 13;
    r = r * (1 - stainN * 0.26) - hole * 26;
    g = g * (1 - stainN * 0.3) - hole * 26;
    b = b * (1 - stainN * 0.38) - hole * 24;
    if (grid) return [86, 86, 80, 0.15];
    return [r, g, b, 0.55 - hole * 0.3 + (fine - 0.5) * 0.2];
  });
}

function genWood(seed: number, r0: number, g0: number, b0: number, contrast: number): Painted {
  return paint((u, v) => {
    const warp = fbm(u, v, 3, 3, 3, seed);
    const grain = fbm(u * 0.4, v, 3, 30, 3, seed + 11);
    const rings = 0.5 + 0.5 * Math.sin((v * 22 + warp * 9 + grain * 4) * Math.PI);
    const fine = fbm(u, v, 40, 40, 2, seed + 17);
    const tone = 0.86 + grain * 0.28;
    const l = tone + (rings - 0.5) * contrast + (fine - 0.5) * 0.1;
    return [r0 * l, g0 * l, b0 * l, 0.5 + (rings - 0.5) * 0.22 + (fine - 0.5) * 0.2];
  });
}

function genDoorPaint(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 3, 3, 3, 501);
    const fine = fbm(u, v, 50, 50, 2, 509);
    const scuff = Math.max(0, fbm(u, v, 5, 7, 2, 517) - 0.6) * 1.8;
    const low = Math.max(0, v - 0.72) * 2.2;
    const chip = fbm(u, v, 12, 12, 2, 523) > 0.72 ? 1 : 0;
    let r = 58 + big * 16 + (fine - 0.5) * 8;
    let g = 77 + big * 17 + (fine - 0.5) * 8;
    let b = 80 + big * 17 + (fine - 0.5) * 8;
    r = r * (1 - low * 0.25) + scuff * 26;
    g = g * (1 - low * 0.25) + scuff * 27;
    b = b * (1 - low * 0.25) + scuff * 26;
    if (chip) {
      r = r * 0.55 + 92 * 0.45;
      g = g * 0.55 + 86 * 0.45;
      b = b * 0.55 + 78 * 0.45;
    }
    return [r, g, b, 0.5 + (fine - 0.5) * 0.25 - scuff * 0.15];
  });
}

function genMetalSteel(): Painted {
  return paint((u, v) => {
    const brush = fbm(u, v, 2, 90, 3, 601);
    const big = fbm(u, v, 2, 2, 3, 607);
    const scratch = fbm(u * 3, v, 3, 60, 2, 613);
    let l = 118 + (brush - 0.5) * 44 + (big - 0.5) * 18 + (scratch - 0.5) * 20;
    const stain = Math.max(0, fbm(u, v, 3, 3, 2, 619) - 0.62) * 1.6;
    l *= 1 - stain * 0.25;
    return [l, l * 1.02, l * 1.04, 0.5 + (brush - 0.5) * 0.5];
  });
}

function genMetalDark(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 3, 3, 3, 701);
    const fine = fbm(u, v, 50, 50, 2, 709);
    const rust = Math.max(0, fbm(u, v, 5, 5, 3, 719) - 0.6) * 2.2;
    const chip = fbm(u, v, 14, 14, 2, 727) > 0.74 ? 1 : 0;
    let r = 46 + big * 16 + (fine - 0.5) * 8;
    let g = 49 + big * 16 + (fine - 0.5) * 8;
    let b = 52 + big * 16 + (fine - 0.5) * 8;
    r = r * (1 - rust * 0.2) + rust * 34;
    g = g * (1 - rust * 0.3) + rust * 14;
    b = b * (1 - rust * 0.35) + rust * 4;
    if (chip) {
      r += 22;
      g += 24;
      b += 24;
    }
    return [r, g, b, 0.5 + (fine - 0.5) * 0.25];
  });
}

function genFabric(seed: number, r0: number, g0: number, b0: number, weave: number): Painted {
  return paint((u, v, x, y) => {
    const w = ((x + y) & 1) * 0.5 + ((Math.floor(x / 2) + Math.floor(y / 2)) & 1) * 0.25;
    const big = fbm(u, v, 3, 3, 3, seed);
    const fine = fbm(u, v, 60, 60, 2, seed + 11);
    const worn = Math.max(0, fbm(u, v, 4, 4, 2, seed + 19) - 0.55) * 1.8;
    const l = 0.82 + big * 0.25 + (fine - 0.5) * 0.14 + (w - 0.37) * weave * 0.35 + worn * 0.16;
    return [r0 * l, g0 * l, b0 * l, 0.5 + (w - 0.37) * weave + (fine - 0.5) * 0.3];
  });
}

function genScreen(staticNoise: boolean): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.fillStyle = staticNoise ? '#0a1212' : '#03100c';
  ctx.fillRect(0, 0, CELL, CELL);
  if (staticNoise) {
    const img = ctx.getImageData(0, 0, CELL, CELL);
    for (let y = 0; y < CELL; y++) {
      for (let x = 0; x < CELL; x++) {
        const n = hash(x, y, 811 + ((y / 24) | 0)) * 58;
        const i = (y * CELL + x) * 4;
        img.data[i] = n * 0.7;
        img.data[i + 1] = n * 0.95;
        img.data[i + 2] = n * 0.9;
      }
    }
    ctx.putImageData(img, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y < CELL; y += 3) ctx.fillRect(0, y, CELL, 1);
  } else {
    // Terminal lines.
    const lines = 15;
    for (let i = 0; i < lines; i++) {
      const y = 26 + i * 15;
      const len = 30 + hash(i, 3, 821) * 160;
      ctx.fillStyle = i === 4 ? 'rgba(190,255,214,0.95)' : `rgba(112,222,168,${0.35 + hash(i, 1, 823) * 0.45})`;
      ctx.fillRect(22, y, len, 4);
      if (hash(i, 7, 827) > 0.55) ctx.fillRect(22, y + 6, len * 0.4, 2);
    }
    ctx.fillStyle = 'rgba(160,255,200,0.9)';
    ctx.fillRect(30, 104, 86, 14);
    ctx.fillStyle = 'rgba(4,16,12,0.95)';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('LIGNE 0', 34, 115);
    ctx.strokeStyle = 'rgba(90,200,150,0.35)';
    ctx.strokeRect(12, 10, 232, 236);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let y = 0; y < CELL; y += 3) ctx.fillRect(0, y, CELL, 1);
  }
  const grad = ctx.createRadialGradient(128, 118, 20, 128, 128, 190);
  grad.addColorStop(0, 'rgba(170,255,220,0.18)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CELL, CELL);
  return { canvas };
}

function genPaper(seed = 901): Painted {
  return paint((u, v) => {
    const fine = fbm(u, v, 40, 40, 2, seed);
    const smudge = Math.max(0, fbm(u, v, 3, 3, 2, seed + 7) - 0.55) * 1.5;
    let l = 196 + (fine - 0.5) * 16 - smudge * 42;
    const stain = Math.max(0, fbm(u, v, 4, 4, 2, seed + 13) - 0.6) * 1.6;
    l -= stain * 30;
    return [l, l * 0.985, l * 0.93, 0.5 + (fine - 0.5) * 0.25];
  });
}

function genWhiteboard(): Painted {
  const { canvas, ctx, } = makeCanvas(CELL);
  const base = genPaper(1001);
  ctx.drawImage(base.canvas, 0, 0);
  // Erased marker clouds.
  for (let i = 0; i < 22; i++) {
    const x = hash(i, 2, 1003) * CELL;
    const y = hash(i, 5, 1007) * CELL;
    const r = 18 + hash(i, 9, 1013) * 42;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(70,86,90,0.10)');
    g.addColorStop(1, 'rgba(70,86,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(28,52,96,0.78)';
  ctx.beginPath();
  ctx.moveTo(24, 46);
  ctx.lineTo(130, 46);
  ctx.moveTo(24, 68);
  ctx.lineTo(96, 68);
  ctx.moveTo(24, 90);
  ctx.lineTo(118, 90);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(140,32,28,0.82)';
  ctx.beginPath();
  ctx.arc(184, 74, 30, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(166, 56);
  ctx.lineTo(202, 92);
  ctx.moveTo(202, 56);
  ctx.lineTo(166, 92);
  ctx.stroke();
  ctx.fillStyle = 'rgba(28,52,96,0.8)';
  ctx.font = 'bold 22px monospace';
  ctx.fillText('LIGNE 0', 24, 132);
  ctx.font = 'bold 15px monospace';
  ctx.fillText('NE PAS RACCROCHER', 24, 162);
  ctx.strokeStyle = 'rgba(30,30,34,0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(24, 196);
  ctx.bezierCurveTo(80, 180, 140, 222, 226, 196);
  ctx.stroke();
  // Frame edge.
  ctx.strokeStyle = 'rgba(40,44,46,0.9)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, CELL - 8, CELL - 8);
  return { canvas };
}

function genLeaf(): Painted {
  return paint((u, v) => {
    const vein = Math.abs(Math.sin((u * 8 + fbm(u, v, 3, 3, 2, 1103) * 2) * Math.PI));
    const big = fbm(u, v, 4, 4, 3, 1107);
    const fine = fbm(u, v, 50, 50, 2, 1111);
    const light = vein > 0.94 ? 26 : 0;
    let r = 34 + big * 24 + light * 1.1 + (fine - 0.5) * 14;
    let g = 68 + big * 34 + light * 1.3 + (fine - 0.5) * 18;
    let b = 32 + big * 16 + light * 0.6 + (fine - 0.5) * 10;
    return [r, g, b, 0.5 + (vein - 0.5) * 0.2 + (fine - 0.5) * 0.25];
  });
}

function genPot(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 4, 4, 3, 1201);
    const fine = fbm(u, v, 50, 50, 2, 1207);
    const l = 0.8 + big * 0.35 + (fine - 0.5) * 0.15;
    return [76 * l, 56 * l, 44 * l, 0.5 + (fine - 0.5) * 0.25];
  });
}

function genSkin(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 5, 5, 3, 1301);
    const fine = fbm(u, v, 60, 60, 2, 1307);
    const l = 0.86 + big * 0.22 + (fine - 0.5) * 0.08;
    return [188 * l, 150 * l, 130 * l, 0.5 + (fine - 0.5) * 0.15];
  });
}

function genHair(): Painted {
  return paint((u, v) => {
    const strand = fbm(u, v, 80, 4, 2, 1401);
    const big = fbm(u, v, 4, 4, 2, 1407);
    const l = 0.7 + strand * 0.5 + big * 0.2;
    return [42 * l, 34 * l, 28 * l, 0.5 + (strand - 0.5) * 0.4];
  });
}

function genCardboard(): Painted {
  return paint((u, v) => {
    const corr = 0.5 + 0.5 * Math.sin(u * 96 * Math.PI);
    const big = fbm(u, v, 4, 4, 3, 1501);
    const fine = fbm(u, v, 40, 40, 2, 1507);
    const tape = Math.abs(u - 0.5) < 0.06 ? 1 : 0;
    const l = 0.8 + big * 0.3 + (corr - 0.5) * 0.08 + (fine - 0.5) * 0.1;
    if (tape) {
      const tl = 0.9 + (fine - 0.5) * 0.15;
      return [124 * tl, 100 * tl, 68 * tl, 0.62 + (fine - 0.5) * 0.1];
    }
    return [112 * l, 92 * l, 68 * l, 0.5 + (corr - 0.5) * 0.25 + (fine - 0.5) * 0.2];
  });
}

function genPlasticWhite(): Painted {
  return paint((u, v) => {
    const big = fbm(u, v, 4, 4, 3, 1601);
    const fine = fbm(u, v, 50, 50, 2, 1607);
    const grime = Math.max(0, fbm(u, v, 5, 5, 2, 1613) - 0.56) * 1.7;
    let l = 164 + (big - 0.5) * 18 + (fine - 0.5) * 8;
    l *= 1 - grime * 0.22;
    return [l, l * 1.01, l * 0.98, 0.5 + (fine - 0.5) * 0.2];
  });
}

function genGlassWindow(): Painted {
  return paint((u, v) => {
    const streak = fbm(u, v, 28, 3, 3, 1701);
    const drop = fbm(u, v, 36, 36, 2, 1707);
    const clouds = fbm(u, v, 3, 3, 3, 1711);
    let r = 8 + clouds * 12 + streak * 8;
    let g = 15 + clouds * 18 + streak * 12;
    let b = 25 + clouds * 24 + streak * 18;
    if (drop > 0.68) {
      r += 28;
      g += 36;
      b += 46;
    }
    // Faint reflection band.
    const band = Math.max(0, 1 - Math.abs(u * 1.4 - v * 0.9 - 0.12) * 5);
    r += band * 16;
    g += band * 20;
    b += band * 24;
    return [r, g, b, 0.5 + (drop - 0.5) * 0.5 + (streak - 0.5) * 0.3];
  });
}

function genMirror(): Painted {
  return paint((u, v) => {
    const smudge = fbm(u, v, 4, 4, 3, 1801);
    const fine = fbm(u, v, 60, 60, 2, 1807);
    const grad = 1 - Math.abs(v - 0.35) * 0.9;
    const l = 44 + grad * 34 + (smudge - 0.5) * 18 + (fine - 0.5) * 6;
    return [l * 0.82, l * 0.96, l * 1.02, 0.5 + (fine - 0.5) * 0.06];
  });
}

function genClockFace(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.fillStyle = '#0c1012';
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.fillStyle = '#c9c5b6';
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3f40';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.fillStyle = '#23282a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92);
    ctx.rotate(a);
    ctx.fillRect(-8, -3, i % 3 === 0 ? 20 : 12, 6);
    ctx.restore();
  }
  // Hands at 03:03.
  ctx.strokeStyle = '#14181a';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 52, 128 + 30);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 + 14, 128 - 82);
  ctx.stroke();
  ctx.strokeStyle = '#8e2a22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(128 - 30, 128 - 64);
  ctx.stroke();
  ctx.fillStyle = '#14181a';
  ctx.beginPath();
  ctx.arc(128, 128, 8, 0, Math.PI * 2);
  ctx.fill();
  // Glass grime.
  const g = ctx.createRadialGradient(110, 100, 10, 128, 128, 160);
  g.addColorStop(0, 'rgba(255,255,255,0.12)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.05)');
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CELL, CELL);
  return { canvas };
}

function genExitSign(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.fillStyle = '#0a2414';
  ctx.fillRect(0, 0, CELL, CELL);
  ctx.fillStyle = '#c8ffd6';
  ctx.font = 'bold 68px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SORTIE', 128, 108);
  ctx.beginPath();
  ctx.moveTo(48, 178);
  ctx.lineTo(150, 178);
  ctx.lineTo(150, 154);
  ctx.lineTo(214, 190);
  ctx.lineTo(150, 226);
  ctx.lineTo(150, 202);
  ctx.lineTo(48, 202);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(170,255,200,0.55)';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, CELL - 16, CELL - 16);
  return { canvas };
}

function genPhoto(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  const g = ctx.createLinearGradient(0, 0, 0, CELL);
  g.addColorStop(0, '#b8a888');
  g.addColorStop(1, '#5e5342');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CELL, CELL);
  // Faded silhouettes: two adults, one child.
  const figure = (x: number, h: number, tone: string) => {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.arc(x, CELL - h + 22, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - 30, CELL);
    ctx.quadraticCurveTo(x - 26, CELL - h + 40, x, CELL - h + 38);
    ctx.quadraticCurveTo(x + 26, CELL - h + 40, x + 30, CELL);
    ctx.closePath();
    ctx.fill();
  };
  figure(80, 140, '#3d3428');
  figure(172, 146, '#443a2e');
  figure(128, 86, '#514434');
  ctx.fillStyle = 'rgba(225,208,170,0.10)';
  for (let i = 0; i < 60; i++) ctx.fillRect(Math.random() * CELL, Math.random() * CELL, 2 + Math.random() * 12, 1);
  // White border.
  ctx.strokeStyle = '#cfc5aa';
  ctx.lineWidth = 14;
  ctx.strokeRect(4, 4, CELL - 8, CELL - 8);
  // Dark corners.
  const v = ctx.createRadialGradient(128, 128, 70, 128, 128, 190);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, CELL, CELL);
  return { canvas };
}

function genPanelGrey(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.drawImage(genMetalSteel().canvas, 0, 0);
  ctx.fillStyle = 'rgba(30,34,36,0.85)';
  ctx.fillRect(20, 24, 216, 208);
  ctx.strokeStyle = '#5d6668';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 24, 216, 208);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 40 + col * 32;
      const y = 48 + row * 46;
      ctx.fillStyle = '#0d1112';
      ctx.fillRect(x - 8, y - 14, 16, 28);
      ctx.fillStyle = row === 1 && col === 4 ? '#d8c36a' : '#2c3335';
      ctx.fillRect(x - 6, y - 12, 12, 10);
      ctx.fillStyle = row === 1 && col === 4 ? '#ff5a3c' : '#86ffb0';
      ctx.beginPath();
      ctx.arc(x, y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#d6c36d';
  ctx.fillRect(32, 206, 88, 16);
  ctx.fillStyle = '#221f16';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('DANGER 400V', 36, 218);
  return { canvas };
}

const SIGN_EXTRA = ['SORTIE', 'POSTE 04', 'NE PAS ENTRER', 'LIGNE 0'];

export function signLabels(): string[] {
  const set = new Set<string>();
  for (const r of Object.values(ROOMS)) for (const d of r.doors) set.add(d.label);
  for (const s of SIGN_EXTRA) set.add(s);
  return [...set].slice(0, 16);
}

function genSignSheet(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.fillStyle = '#0a0e0f';
  ctx.fillRect(0, 0, CELL, CELL);
  const labels = signLabels();
  const rows = 16;
  const h = CELL / rows;
  for (let i = 0; i < rows; i++) {
    const y = i * h;
    // Brushed dark plate.
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#2e3a3a');
    g.addColorStop(0.5, '#222c2c');
    g.addColorStop(1, '#182020');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, CELL, h);
    ctx.fillStyle = 'rgba(210,220,214,0.25)';
    ctx.fillRect(4, y + 1, CELL - 8, 1);
    ctx.fillStyle = '#d8d9c8';
    ctx.font = 'bold 12px "Arial Narrow", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = labels[i] ?? ['COULOIR', 'ACCUEIL', 'BUREAU', 'SORTIE', 'ARCHIVES', 'SANITAIRES', 'SURVEILLANCE', 'REPOS'][i];
    ctx.fillText(label, CELL / 2, y + h / 2 + 1);
  }
  return { canvas };
}

function genDecalBlood(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.clearRect(0, 0, CELL, CELL);
  const blob = (x: number, y: number, r: number, a: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(74,8,8,${a})`);
    g.addColorStop(0.6, `rgba(48,5,5,${a * 0.92})`);
    g.addColorStop(0.86, `rgba(30,3,3,${a * 0.6})`);
    g.addColorStop(1, 'rgba(20,2,2,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.7 + Math.random() * 0.3), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  };
  blob(128, 130, 82, 0.95);
  blob(92, 98, 42, 0.8);
  blob(172, 152, 46, 0.75);
  blob(140, 186, 32, 0.6);
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 78 + Math.random() * 46;
    const r = 3 + Math.random() * 13;
    blob(128 + Math.cos(a) * d, 130 + Math.sin(a) * d * 0.85, r, 0.5 + Math.random() * 0.45);
  }
  // Drips.
  ctx.strokeStyle = 'rgba(58,6,6,0.78)';
  for (let i = 0; i < 7; i++) {
    ctx.lineWidth = 2 + Math.random() * 5;
    ctx.beginPath();
    const x = 60 + Math.random() * 150;
    const y = 150 + Math.random() * 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 22, y + 20 + Math.random() * 44);
    ctx.stroke();
  }
  return { canvas };
}

function genDecalHand(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.clearRect(0, 0, CELL, CELL);
  ctx.fillStyle = 'rgba(64,7,7,0.88)';
  ctx.save();
  ctx.translate(128, 150);
  ctx.rotate(-0.24);
  // Palm.
  ctx.beginPath();
  ctx.ellipse(0, 10, 44, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fingers.
  const fingers = [
    [-30, -30, -14, 74],
    [-12, -44, -4, 86],
    [8, -46, 8, 84],
    [26, -34, 22, 72],
  ];
  for (const [x, y, ang, len] of fingers) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((ang * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, -len / 2, 12, len / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Thumb.
  ctx.save();
  ctx.translate(-48, 8);
  ctx.rotate(-0.9);
  ctx.beginPath();
  ctx.ellipse(0, -30, 14, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // Smear streaks.
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = `rgba(54,6,6,${0.18 + Math.random() * 0.35})`;
    ctx.lineWidth = 3 + Math.random() * 8;
    ctx.beginPath();
    const x = 70 + Math.random() * 130;
    const y = 90 + Math.random() * 120;
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 30, y + 24 + Math.random() * 40);
    ctx.stroke();
  }
  return { canvas };
}

function genDecalScrawl(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.clearRect(0, 0, CELL, CELL);
  ctx.fillStyle = 'rgba(72,9,9,0.9)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.translate(128, 128);
  ctx.rotate(-0.06);
  ctx.font = 'bold 44px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('RÉPONDS', 0, -62);
  ctx.font = 'bold 34px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('POSTE 04', 4, 2);
  ctx.font = 'bold 38px "Arial Narrow", Arial, sans-serif';
  ctx.fillText('IL ATTEND', -2, 62);
  // Runs.
  ctx.strokeStyle = 'rgba(58,7,7,0.7)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 5; i++) {
    const x = -80 + i * 40 + Math.random() * 12;
    const y = 10 + Math.random() * 50;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 8, y + 26 + Math.random() * 40);
    ctx.stroke();
  }
  ctx.restore();
  return { canvas };
}

function genDecalShadow(): Painted {
  const { canvas, ctx } = makeCanvas(CELL);
  ctx.clearRect(0, 0, CELL, CELL);
  const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  g.addColorStop(0, 'rgba(0,0,0,0.72)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CELL, CELL);
  return { canvas };
}

// ── material table ───────────────────────────────────────────────────────────

interface Spec {
  name: string;
  rough: number;
  emit?: number;
  normal?: number;
  make: () => Painted;
}

const SPECS: Spec[] = [
  { name: 'floor_carpet', rough: 0.96, normal: 5, make: genCarpet },
  { name: 'floor_tile', rough: 0.5, normal: 4, make: genFloorTile },
  { name: 'floor_concrete', rough: 0.82, normal: 4, make: () => genConcrete(101, 112) },
  { name: 'floor_wood', rough: 0.55, normal: 4, make: genWoodFloor },
  { name: 'wall_plaster', rough: 0.86, normal: 2.5, make: genWallPlaster },
  { name: 'wall_institutional', rough: 0.72, normal: 2.5, make: () => genWallInstitutional(false) },
  { name: 'wall_concrete', rough: 0.88, normal: 3.5, make: genWallConcrete },
  { name: 'wall_old', rough: 0.9, normal: 3, make: () => genWallInstitutional(true) },
  { name: 'ceiling_acoustic', rough: 0.95, normal: 3.5, make: genAcousticCeiling },
  { name: 'ceiling_concrete', rough: 0.9, normal: 3, make: () => genConcrete(201, 82) },
  { name: 'wood_dark', rough: 0.42, normal: 3, make: () => genWood(301, 78, 50, 30, 0.2) },
  { name: 'wood_light', rough: 0.4, normal: 3, make: () => genWood(351, 156, 122, 80, 0.14) },
  { name: 'door_paint', rough: 0.45, normal: 2, make: genDoorPaint },
  { name: 'metal_steel', rough: 0.3, normal: 2.5, make: genMetalSteel },
  { name: 'metal_dark', rough: 0.48, normal: 2.5, make: genMetalDark },
  { name: 'fabric_blue', rough: 0.94, normal: 4, make: () => genFabric(801, 34, 46, 64, 0.8) },
  { name: 'fabric_dark', rough: 0.95, normal: 4, make: () => genFabric(851, 30, 32, 36, 0.7) },
  { name: 'fabric_sofa', rough: 0.93, normal: 4, make: () => genFabric(871, 78, 70, 52, 0.9) },
  { name: 'screen_green', rough: 0.2, emit: 1.35, make: () => genScreen(false) },
  { name: 'screen_static', rough: 0.2, emit: 1.05, make: () => genScreen(true) },
  { name: 'paper', rough: 0.9, normal: 1.5, make: () => genPaper() },
  { name: 'whiteboard', rough: 0.22, make: genWhiteboard },
  { name: 'leaf', rough: 0.68, normal: 3, make: genLeaf },
  { name: 'pot', rough: 0.8, normal: 3, make: genPot },
  { name: 'skin', rough: 0.58, normal: 1.5, make: genSkin },
  { name: 'cloth_dark', rough: 0.9, normal: 3.5, make: () => genFabric(901, 36, 40, 48, 0.6) },
  { name: 'cloth_light', rough: 0.88, normal: 3.5, make: () => genFabric(931, 146, 142, 130, 0.5) },
  { name: 'hair_dark', rough: 0.62, normal: 3, make: genHair },
  { name: 'cardboard', rough: 0.9, normal: 3, make: genCardboard },
  { name: 'plastic_white', rough: 0.36, normal: 2, make: genPlasticWhite },
  { name: 'glass_window', rough: 0.08, emit: 0.42, normal: 3, make: genGlassWindow },
  { name: 'mirror', rough: 0.06, emit: 0.14, normal: 1, make: genMirror },
  { name: 'clock_face', rough: 0.2, emit: 0.32, make: genClockFace },
  { name: 'exit_sign', rough: 0.3, emit: 2.1, make: genExitSign },
  { name: 'photo', rough: 0.38, emit: 0.06, make: genPhoto },
  { name: 'panel_grey', rough: 0.45, normal: 2, make: genPanelGrey },
  { name: 'sign_sheet', rough: 0.4, make: genSignSheet },
  { name: 'decal_blood', rough: 0.35, make: genDecalBlood },
  { name: 'decal_hand', rough: 0.35, make: genDecalHand },
  { name: 'decal_scrawl', rough: 0.6, make: genDecalScrawl },
  { name: 'decal_shadow', rough: 1, make: genDecalShadow },
  { name: 'marker_amber', rough: 0.4, emit: 1.3, make: () => flat('#e0ac69', 0) },
  { name: 'candle_flame', rough: 0.4, emit: 2.2, make: () => flat('#ffb45a', 0) },
];

export interface MaterialInfo {
  id: number;
  name: string;
  rough: number;
  emit: number;
  /** Atlas UV rect: [u0, v0, u1, v1]. */
  uv: [number, number, number, number];
}

export interface Atlas {
  albedo: HTMLCanvasElement;
  normal: HTMLCanvasElement;
  materials: MaterialInfo[];
  byName: Map<string, MaterialInfo>;
}

let cached: Atlas | null = null;

function blitCell(dst: Ctx, src: HTMLCanvasElement, dx: number, dy: number): void {
  dst.drawImage(src, 0, 0, CELL, CELL, dx, dy, CELL, CELL);
  const edge = (sx: number, sy: number, sw: number, sh: number, tx: number, ty: number, tw: number, th: number) => {
    dst.drawImage(src, sx, sy, sw, sh, tx, ty, tw, th);
  };
  // Wrapped gutters so mipmaps bleed only with the same texture.
  edge(CELL - PAD, 0, PAD, CELL, dx - PAD, dy, PAD, CELL);
  edge(0, 0, PAD, CELL, dx + CELL, dy, PAD, CELL);
  edge(0, CELL - PAD, CELL, PAD, dx, dy - PAD, CELL, PAD);
  edge(0, 0, CELL, PAD, dx, dy + CELL, CELL, PAD);
  edge(CELL - PAD, CELL - PAD, PAD, PAD, dx - PAD, dy - PAD, PAD, PAD);
  edge(0, CELL - PAD, PAD, PAD, dx + CELL, dy - PAD, PAD, PAD);
  edge(CELL - PAD, 0, PAD, PAD, dx - PAD, dy + CELL, PAD, PAD);
  edge(0, 0, PAD, PAD, dx + CELL, dy + CELL, PAD, PAD);
}

function buildAtlas(): Atlas {
  const albedo = makeCanvas(ATLAS_SIZE);
  const normal = makeCanvas(ATLAS_SIZE);
  albedo.ctx.fillStyle = '#808080';
  albedo.ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  normal.ctx.fillStyle = '#8080ff';
  normal.ctx.fillRect(0, 0, ATLAS_SIZE, ATLAS_SIZE);
  const materials: MaterialInfo[] = [];
  const byName = new Map<string, MaterialInfo>();
  SPECS.forEach((spec, id) => {
    const col = id % GRID;
    const row = Math.floor(id / GRID);
    if (row >= GRID) throw new Error('Atlas 3D trop petit : trop de matériaux');
    const cx = col * STRIDE + PAD;
    const cy = row * STRIDE + PAD;
    const made = spec.make();
    blitCell(albedo.ctx, made.canvas, cx, cy);
    if (made.height && spec.normal) {
      const nrm = normalFromHeight(made.height, spec.normal);
      blitCell(normal.ctx, nrm, cx, cy);
    } else {
      // Flat normal cell.
      const nrm = makeCanvas(CELL);
      nrm.ctx.fillStyle = '#8080ff';
      nrm.ctx.fillRect(0, 0, CELL, CELL);
      blitCell(normal.ctx, nrm.canvas, cx, cy);
    }
    const info: MaterialInfo = {
      id,
      name: spec.name,
      rough: spec.rough,
      emit: spec.emit ?? 0,
      uv: [cx / ATLAS_SIZE, cy / ATLAS_SIZE, (cx + CELL) / ATLAS_SIZE, (cy + CELL) / ATLAS_SIZE],
    };
    materials.push(info);
    byName.set(spec.name, info);
  });
  return { albedo: albedo.canvas, normal: normal.canvas, materials, byName };
}

export function getAtlas(): Atlas {
  if (!cached) cached = buildAtlas();
  return cached;
}

export function mat(name: string): MaterialInfo {
  const m = getAtlas().byName.get(name);
  if (!m) throw new Error(`Matériau 3D inconnu : ${name}`);
  return m;
}

/** Sub-rectangle (local UV 0..1) for one row of the door sign sheet. */
export function signRowUV(label: string): [number, number, number, number] {
  const labels = signLabels();
  let i = labels.indexOf(label);
  if (i < 0) i = 0;
  return [0, i / 16, 1, (i + 1) / 16];
}
