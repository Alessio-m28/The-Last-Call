/**
 * Procedural PBR material library for the WebGL 2 engine.
 *
 * Every surface is generated at runtime — no external asset. Each material is
 * a texture-array layer with three maps:
 *   albedo  (sRGB colour, alpha for decals)
 *   normal  (tangent-space normal map derived from a height field)
 *   orm     (R = cavity AO, G = roughness, B = metallic, A = height)
 *
 * The ORM array is stored at half resolution to keep GPU memory low.
 */
import { ROOMS } from './rooms';

export const MAT_SIZE = 384;
export const LOW_MAT_SIZE = 192;

export const MF_FOLIAGE = 2;
export const MF_SKIN = 4;
export const MF_CLOTH = 8;

// ── periodic noise tables (built once) ───────────────────────────────────────

const NT = 256;
const TM = NT - 1;
let noiseTables: Float32Array[] = [];

function initNoise(): void {
  noiseTables = [];
  for (let k = 0; k < 8; k++) {
    const lattice = new Float32Array(64);
    let s = (1234567 + k * 7919) | 0;
    for (let i = 0; i < 64; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      lattice[i] = ((s >>> 9) & 0xffff) / 65535;
    }
    const t = new Float32Array(NT * NT);
    const cell = NT / 8;
    for (let y = 0; y < NT; y++) {
      const fy = y / cell;
      const y0 = Math.floor(fy) & 7;
      const y1 = (y0 + 1) & 7;
      let ty = fy - Math.floor(fy);
      ty = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
      for (let x = 0; x < NT; x++) {
        const fx = x / cell;
        const x0 = Math.floor(fx) & 7;
        const x1 = (x0 + 1) & 7;
        let tx = fx - Math.floor(fx);
        tx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
        const a = lattice[y0 * 8 + x0];
        const b = lattice[y0 * 8 + x1];
        const c = lattice[y1 * 8 + x0];
        const d = lattice[y1 * 8 + x1];
        t[y * NT + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
      }
    }
    noiseTables.push(t);
  }
}

/** Sample periodic noise table at tile coordinates (1 = full table). */
function nz(t: Float32Array, x: number, y: number): number {
  const xf = x * NT;
  const yf = y * NT;
  const xi = Math.floor(xf);
  const yi = Math.floor(yf);
  const dx = xf - xi;
  const dy = yf - yi;
  const x0 = xi & TM;
  const x1 = (xi + 1) & TM;
  const y0 = (yi & TM) * NT;
  const y1 = ((yi + 1) & TM) * NT;
  const a = t[y0 + x0];
  const b = t[y0 + x1];
  const c = t[y1 + x0];
  const d = t[y1 + x1];
  return a + (b - a) * dx + (c - a) * dy + (a - b - c + d) * dx * dy;
}

function fbm(k: number, u: number, v: number, freq: number, oct: number, ox = 0, oy = 0): number {
  if (!noiseTables.length) initNoise();
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = freq;
  for (let i = 0; i < oct; i++) {
    sum += nz(noiseTables[(k + i) & 7], u * f + ox + i * 0.31, v * f + oy + i * 0.57) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

/** Ridged noise: thin bright lines where the base noise crosses 0.5. */
function ridged(k: number, u: number, v: number, freq: number, oct: number, ox = 0, oy = 0): number {
  if (!noiseTables.length) initNoise();
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let f = freq;
  for (let i = 0; i < oct; i++) {
    const n = nz(noiseTables[(k + i) & 7], u * f + ox + i * 0.43, v * f + oy + i * 0.19);
    sum += (1 - Math.abs(2 * n - 1)) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

function hash(x: number, y: number, seed: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) | 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smooth(a: number, b: number, x: number): number {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// ── layer builders ──────────────────────────────────────────────────────────

interface RawLayer {
  albedo: Uint8ClampedArray;
  height: Float32Array | null;
  rough: Float32Array | null;
  metal: Float32Array | null;
}

const P = { r: 0, g: 0, b: 0, a: 255, h: 0.5, rg: -1, mt: -1 };

function paint(S: number, fn: (u: number, v: number, x: number, y: number) => void, useHeight = true): RawLayer {
  const albedo = new Uint8ClampedArray(S * S * 4);
  const height = useHeight ? new Float32Array(S * S) : null;
  let rough: Float32Array | null = null;
  let metal: Float32Array | null = null;
  for (let y = 0; y < S; y++) {
    const v = (y + 0.5) / S;
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S;
      P.r = 0;
      P.g = 0;
      P.b = 0;
      P.a = 255;
      P.h = 0.5;
      P.rg = -1;
      P.mt = -1;
      fn(u, v, x, y);
      const i = y * S + x;
      const j = i * 4;
      albedo[j] = P.r;
      albedo[j + 1] = P.g;
      albedo[j + 2] = P.b;
      albedo[j + 3] = P.a;
      if (height) height[i] = P.h;
      if (P.rg >= 0) {
        if (!rough) {
          rough = new Float32Array(S * S);
          rough.fill(-1);
        }
        rough[i] = P.rg;
      }
      if (P.mt >= 0) {
        if (!metal) {
          metal = new Float32Array(S * S);
          metal.fill(-1);
        }
        metal[i] = P.mt;
      }
    }
  }
  return { albedo, height, rough, metal };
}

/** Canvas-drawn layer: the callback draws in a 256 × 256 coordinate space. */
function drawn(S: number, draw: (ctx: CanvasRenderingContext2D) => void, clear = false): RawLayer {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D indisponible');
  if (clear) ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.scale(S / 256, S / 256);
  draw(ctx);
  ctx.restore();
  const img = ctx.getImageData(0, 0, S, S);
  return { albedo: img.data, height: null, rough: null, metal: null };
}

// ── floor generators ────────────────────────────────────────────────────────

function genCarpet(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const mott = fbm(0, u, v, 3, 3, 0.1, 0.2);
    const fine = fbm(1, u, v, 40, 2);
    const fibre = hash(u * 384, v * 384, 5);
    const tuft = fbm(2, u, v, 64, 1, 0.3, 0.6);
    let r = 42 + mott * 22 + (fine - 0.5) * 22 + (fibre - 0.5) * 14 + (tuft - 0.5) * 10;
    let g = 48 + mott * 22 + (fine - 0.5) * 21 + (fibre - 0.5) * 13 + (tuft - 0.5) * 10;
    let b = 58 + mott * 24 + (fine - 0.5) * 20 + (fibre - 0.5) * 13 + (tuft - 0.5) * 9;
    const stain = Math.max(0, fbm(3, u, v, 2, 3, 0.4, 0.7) - 0.54) * 2.1;
    const damp = Math.max(0, fbm(4, u, v, 3, 2, 0.2, 0.5) - 0.56) * 1.8;
    r *= 1 - stain * 0.42 - damp * 0.2;
    g *= 1 - stain * 0.38 - damp * 0.18;
    b *= 1 - stain * 0.3 - damp * 0.12;
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.5 + (fine - 0.5) * 0.55 + (fibre - 0.5) * 0.55 + (tuft - 0.5) * 0.35;
    P.rg = 0.93 + (fine - 0.5) * 0.05 + stain * 0.05;
  });
}

function genFloorTile(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const n = 4;
    const gx = u * n;
    const gy = v * n;
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    const fx = gx - tx;
    const fy = gy - ty;
    const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
    const grout = edge < 0.028 ? 1 : 0;
    const bevel = smooth(0.028, 0.075, edge);
    const tone = 0.88 + hash(tx, ty, 31) * 0.2;
    const warm = (hash(tx, ty, 47) - 0.5) * 16;
    const vein = ridged(5, u, v, 6, 3, tx * 0.13, ty * 0.17);
    const veinMask = Math.max(0, vein - 0.72) * 2.8;
    const dirt = fbm(3, u, v, 3, 3, 0.15, 0.4);
    const fine = fbm(1, u, v, 48, 2);
    const scuff = Math.max(0, fbm(4, u, v, 5, 2, 0.6, 0.1) - 0.55) * 1.7;
    const corner = (1 - smooth(0.0, 0.16, edge)) * (0.5 + 0.5 * fbm(2, u, v, 24, 2));
    let r = (156 + warm) * tone;
    let g = (152 + warm * 0.6) * tone;
    let b = (138 - warm * 0.4) * tone;
    // Marble-like veins slightly lighter / cooler.
    r += veinMask * 16;
    g += veinMask * 18;
    b += veinMask * 20;
    const dirtMul = 0.78 + dirt * 0.36 + (fine - 0.5) * 0.1;
    r = r * dirtMul - scuff * 46 - corner * 44;
    g = g * dirtMul - scuff * 46 - corner * 42;
    b = b * dirtMul - scuff * 42 - corner * 38;
    if (grout) {
      const gv = 56 + dirt * 26 + (fine - 0.5) * 10;
      P.r = gv;
      P.g = gv - 2;
      P.b = gv - 6;
      P.h = 0.12;
      P.rg = 0.82;
      return;
    }
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.42 + bevel * 0.22 + (fine - 0.5) * 0.05 - veinMask * 0.02;
    P.rg = clamp(0.2 + scuff * 0.22 + dirt * 0.16 - veinMask * 0.05 + (fine - 0.5) * 0.08, 0.12, 0.7);
  });
}

function genFloorConcrete(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 2, 4);
    const mid = fbm(1, u, v, 9, 3, 0.2, 0.4);
    const fine = fbm(2, u, v, 48, 2);
    const stain = Math.max(0, fbm(3, u, v, 3, 3, 0.4, 0.1) - 0.54) * 2.0;
    const oil = Math.max(0, fbm(4, u, v, 2, 3, 0.7, 0.3) - 0.63) * 2.8;
    const ridge = ridged(5, u, v, 4, 3, 0.2, 0.6);
    const crack = smooth(0.9, 0.995, ridge);
    const aggregate = hash(u * 384, v * 384, 17) > 0.965 ? 1 : 0;
    let l = 104 * (0.72 + big * 0.38 + (mid - 0.5) * 0.3 + (fine - 0.5) * 0.14);
    l *= 1 - stain * 0.26 - oil * 0.3 - crack * 0.45 + aggregate * 0.1;
    const tint = (fbm(6, u, v, 2, 2, 0.1, 0.9) - 0.5) * 14;
    P.r = l * 1.02 + tint;
    P.g = l + tint * 0.6;
    P.b = l * 0.96 - tint * 0.4;
    P.h = 0.5 + (mid - 0.5) * 0.34 + (fine - 0.5) * 0.3 - crack * 0.42 + aggregate * 0.05;
    P.rg = clamp(0.56 + (fine - 0.5) * 0.16 - oil * 0.36 - stain * 0.1, 0.14, 0.86);
  });
}

function genFloorWood(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const rows = 6;
    const rv = v * rows;
    const row = Math.floor(rv);
    const fv = rv - row;
    const offset = hash(row, 3, 5);
    const pu = u + offset;
    const seg = Math.floor(pu * 1.5);
    const endFrac = pu * 1.5 - seg;
    const gapV = fv < 0.045 || fv > 0.955;
    const gapU = Math.abs(endFrac - 0.5) > 0.493;
    const gap = gapV || gapU;
    const edgeD = Math.min(fv, 1 - fv) / 0.045;
    const grain = fbm(2, pu * 0.35 + seg * 0.13, v * 0.4, 12, 3);
    const fineG = fbm(3, pu, v, 40, 2);
    const rings = 0.5 + 0.5 * Math.sin((fv * 9 + grain * 7 + offset * 9 + seg * 2.3) * Math.PI);
    const tone = 0.78 + hash(row, seg, 9) * 0.34;
    const knotN = fbm(5, pu * 0.8, v * 0.8, 6, 2, 0.3, 0.6);
    const knot = Math.max(0, 1 - Math.abs(knotN - 0.5) * 14);
    const wear = fbm(4, u, v, 2, 2, 0.4, 0.2);
    let r = 104 * tone + rings * 22 + (grain - 0.5) * 26 - knot * 34;
    let g = 70 * tone + rings * 15 + (grain - 0.5) * 18 - knot * 26;
    let b = 44 * tone + rings * 9 + (grain - 0.5) * 12 - knot * 18;
    const shade = (0.8 + wear * 0.34) * (1 - (seg & 1) * 0.07) + (fineG - 0.5) * 0.08;
    r *= shade;
    g *= shade;
    b *= shade;
    if (gap) {
      P.r = 24;
      P.g = 17;
      P.b = 11;
      P.h = 0.08;
      P.rg = 0.9;
      return;
    }
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.4 + smooth(0, 1, edgeD) * 0.14 + (rings - 0.5) * 0.1 + (grain - 0.5) * 0.12 - knot * 0.08;
    P.rg = clamp(0.3 + (fineG - 0.5) * 0.1 + (1 - wear) * 0.22 + (rings - 0.5) * 0.1, 0.16, 0.72);
  });
}

function genFloorTileWhite(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const n = 6;
    const gx = u * n;
    const gy = v * n;
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    const fx = gx - tx;
    const fy = gy - ty;
    const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
    const grout = edge < 0.06 ? 1 : 0;
    const bevel = smooth(0.06, 0.16, edge);
    const accent = (tx + ty * 3) % 7 === 0;
    const tone = 0.9 + hash(tx, ty, 51) * 0.14;
    const dirt = fbm(2, u, v, 3, 3, 0.2, 0.5);
    const fine = fbm(1, u, v, 44, 2);
    const corner = (1 - smooth(0, 0.3, edge)) * (0.4 + 0.6 * fbm(4, u, v, 20, 2));
    const stain = Math.max(0, fbm(3, u, v, 4, 3, 0.6, 0.2) - 0.58) * 2.2;
    let r = (accent ? 70 : 188) * tone;
    let g = (accent ? 108 : 194) * tone;
    let b = (accent ? 104 : 188) * tone;
    r = r * (0.86 + dirt * 0.2) + (fine - 0.5) * 10 - corner * 52 - stain * 46;
    g = g * (0.86 + dirt * 0.2) + (fine - 0.5) * 10 - corner * 50 - stain * 42;
    b = b * (0.86 + dirt * 0.2) + (fine - 0.5) * 10 - corner * 46 - stain * 38;
    if (grout) {
      const gv = 40 + dirt * 26;
      P.r = gv;
      P.g = gv + 4;
      P.b = gv + 2;
      P.h = 0.08;
      P.rg = 0.82;
      return;
    }
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.42 + bevel * 0.24 + (fine - 0.5) * 0.03;
    P.rg = clamp(0.16 + corner * 0.25 + stain * 0.2 + (fine - 0.5) * 0.06, 0.1, 0.6);
  });
}

// ── wall generators ─────────────────────────────────────────────────────────

function genWallPlaster(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 2, 3, 0.1, 0.3);
    const roll = fbm(1, u, v, 18, 2);
    const fine = fbm(2, u, v, 60, 2);
    const streak = fbm(3, u, v, 14, 3, 0.2, 0.4);
    const stain = Math.max(0, streak - 0.55) * 1.8;
    const ridge = ridged(4, u, v, 4, 3, 0.3, 0.1);
    const crack = smooth(0.92, 0.998, ridge);
    const scuff = Math.max(0, fbm(5, u, v, 4, 9, 0.5, 0.2) - 0.6) * 1.6;
    const dampLow = smooth(0.55, 1.0, v) * fbm(6, u, v, 4, 2, 0.1, 0.7);
    let r = 148 + (big - 0.5) * 24 + (roll - 0.5) * 12 + (fine - 0.5) * 7;
    let g = 144 + (big - 0.5) * 23 + (roll - 0.5) * 12 + (fine - 0.5) * 7;
    let b = 124 + (big - 0.5) * 20 + (roll - 0.5) * 12 + (fine - 0.5) * 7;
    // Yellowed damp patches.
    r *= 1 - stain * 0.16 + dampLow * 0.06;
    g *= 1 - stain * 0.18 + dampLow * 0.03;
    b *= 1 - stain * 0.24 - dampLow * 0.05;
    r -= scuff * 30 + crack * 34;
    g -= scuff * 30 + crack * 34;
    b -= scuff * 26 + crack * 32;
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.5 + (roll - 0.5) * 0.3 + (fine - 0.5) * 0.1 - crack * 0.32 - scuff * 0.1;
    P.rg = clamp(0.86 + (roll - 0.5) * 0.06 + dampLow * 0.04, 0.7, 0.96);
  });
}

function genWallInstitutional(old: boolean): RawLayer {
  const seed = old ? 4 : 2;
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(seed, u, v, 2, 3, 0.2, 0.1);
    const fine = fbm(1, u, v, 40, 2);
    const streak = fbm(3, u, v, 16, 3, 0.1, 0.6);
    const stain = Math.max(0, streak - 0.54) * 1.9;
    const scuff = Math.max(0, fbm(4, u, v, 4, 9, 0.3, 0.4) - 0.6) * 1.8;
    const trim = Math.abs(v - 0.585) < 0.014;
    const rail = v > 0.585 && v < 0.63;
    const lower = v >= 0.63;
    let r: number;
    let g: number;
    let b: number;
    let h = 0.5 + (fine - 0.5) * 0.14;
    let rg = 0.78;
    if (lower) {
      const grime = fbm(5, u, v, 5, 2, 0.4, 0.1);
      r = 50 + big * 16 + (fine - 0.5) * 9 + grime * 10;
      g = 74 + big * 17 + (fine - 0.5) * 9 + grime * 10;
      b = 66 + big * 15 + (fine - 0.5) * 9 + grime * 9;
      r += scuff * 30;
      g += scuff * 34;
      b += scuff * 30;
      h += 0.08;
      rg = 0.62;
    } else {
      r = 148 + (big - 0.5) * 20 + (fine - 0.5) * 9;
      g = 144 + (big - 0.5) * 20 + (fine - 0.5) * 9;
      b = 126 + (big - 0.5) * 17 + (fine - 0.5) * 9;
      r *= 1 - stain * 0.15;
      g *= 1 - stain * 0.15;
      b *= 1 - stain * 18 * 0.01;
      r -= scuff * 30;
      g -= scuff * 30;
      b -= scuff * 26;
      // Subtle vertical fabric-backed wall covering ribs.
      const rib = Math.sin(u * Math.PI * 2 * 64) * 0.5 + 0.5;
      r += (rib - 0.5) * 5;
      g += (rib - 0.5) * 5;
      b += (rib - 0.5) * 5;
      h += (rib - 0.5) * 0.08;
      rg = 0.84;
    }
    if (trim || rail) {
      P.r = 26 + big * 8;
      P.g = 38 + big * 9;
      P.b = 34 + big * 9;
      P.h = 0.62 + (fine - 0.5) * 0.1;
      P.rg = 0.55;
      return;
    }
    if (old) {
      const edge = Math.min(1, Math.max(0, Math.abs(v - 0.5) * 2 - 0.5) * 1.8);
      const mold = Math.max(0, fbm(6, u, v, 4, 3, 0.3, 0.7) - 0.55) * 2.3 * edge;
      r *= 1 - mold * 0.4;
      g *= 1 - mold * 0.3;
      b *= 1 - mold * 0.36;
      const peelN = fbm(7, u, v, 5, 3, 0.6, 0.2);
      if (peelN > 0.62) {
        const t = smooth(0.62, 0.7, peelN) * 0.75;
        r = mix(r, 92, t);
        g = mix(g, 84, t);
        b = mix(b, 72, t);
        h -= 0.2 * t;
        rg = mix(rg, 0.92, t);
      }
      const ridge = ridged(5, u, v, 5, 3, 0.1, 0.5);
      const crack = smooth(0.93, 0.998, ridge);
      r *= 1 - crack * 0.5;
      g *= 1 - crack * 0.5;
      b *= 1 - crack * 0.5;
      h -= crack * 0.22;
    }
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = h;
    P.rg = rg;
  });
}

function genWallConcrete(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 2, 4, 0.2, 0.3);
    const mid = fbm(1, u, v, 9, 3, 0.1, 0.5);
    const fine = fbm(2, u, v, 48, 2);
    const damp = Math.max(0, fbm(3, u, v, 3, 5, 0.4, 0.1) - 0.52) * 2.0;
    const streak = Math.max(0, fbm(4, u, v, 24, 2, 0.2, 0.3) - 0.55) * 1.8;
    const ridge = ridged(5, u, v, 5, 3, 0.3, 0.2);
    const crack = smooth(0.9, 0.997, ridge);
    // Formwork: 3 panels high, 2 across.
    const vf = (v * 3) % 1;
    const uf = (u * 2) % 1;
    const hJoint = vf < 0.016 || vf > 0.984 ? 1 : 0;
    const vJoint = Math.abs(uf - 0.5) < 0.007 ? 1 : 0;
    const tu = ((uf * 2) % 1) - 0.5;
    const tv = (((v + 1 / 6) * 3) % 1) - 0.5;
    const tieD = Math.hypot(tu * 0.5, tv * 0.9);
    const tie = tieD < 0.024 ? 1 - tieD / 0.024 : 0;
    const panel = hash(Math.floor(u * 2), Math.floor(v * 3), 77);
    let l = 106 * (0.72 + big * 0.36 + (mid - 0.5) * 0.26 + (fine - 0.5) * 0.12 + (panel - 0.5) * 0.1);
    l *= 1 - damp * 0.3 - streak * 0.2;
    l *= 1 - crack * 0.4 - hJoint * 0.22 - vJoint * 0.12 - tie * 0.55;
    l *= 0.88 + v * 0.12;
    const warm = (fbm(6, u, v, 2, 2, 0.6, 0.4) - 0.5) * 12;
    P.r = l * 1.02 + warm;
    P.g = l + warm * 0.5;
    P.b = l * 0.96 - warm * 0.3;
    P.h =
      0.55 +
      (mid - 0.5) * 0.26 +
      (fine - 0.5) * 0.2 -
      crack * 0.4 -
      hJoint * 0.34 -
      vJoint * 0.18 -
      tie * 0.5;
    P.rg = clamp(0.82 + (fine - 0.5) * 0.1 - damp * 0.14, 0.5, 0.95);
  });
}

function genWallTile(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const n = 4;
    const gx = u * n;
    const gy = v * n;
    const tx = Math.floor(gx);
    const ty = Math.floor(gy);
    const fx = gx - tx;
    const fy = gy - ty;
    const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
    const grout = edge < 0.035 ? 1 : 0;
    const bevel = smooth(0.035, 0.13, edge);
    const tone = 0.9 + hash(tx, ty, 91) * 0.14;
    const fine = fbm(1, u, v, 48, 2);
    const dirt = fbm(2, u, v, 3, 3, 0.1, 0.4);
    const soap = Math.max(0, fbm(3, u, v, 4, 3, 0.4, 0.2) - 0.55) * 2.0;
    const corner = (1 - smooth(0, 0.3, edge)) * (0.35 + 0.65 * fbm(4, u, v, 22, 2));
    const ridge = ridged(5, u, v, 7, 2, tx * 0.21, ty * 0.17);
    const crack = smooth(0.94, 0.998, ridge);
    let r = 186 * tone;
    let g = 192 * tone;
    let b = 186 * tone;
    r = r * (0.84 + dirt * 0.2) + (fine - 0.5) * 8 - corner * 54 - soap * 34 - crack * 60;
    g = g * (0.84 + dirt * 0.2) + (fine - 0.5) * 8 - corner * 52 - soap * 30 - crack * 60;
    b = b * (0.84 + dirt * 0.2) + (fine - 0.5) * 8 - corner * 48 - soap * 30 - crack * 58;
    if (grout) {
      const gv = 44 + dirt * 22;
      P.r = gv;
      P.g = gv + 3;
      P.b = gv;
      P.h = 0.08;
      P.rg = 0.86;
      return;
    }
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.44 + bevel * 0.24 + (fine - 0.5) * 0.03 - crack * 0.2;
    P.rg = clamp(0.14 + corner * 0.3 + soap * 0.26 + (fine - 0.5) * 0.05, 0.08, 0.62);
  });
}

function genWallPanel(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const panels = 4;
    const gu = u * panels;
    const pi = Math.floor(gu);
    const fu = gu - pi;
    const groove = fu < 0.035 || fu > 0.965;
    const gEdge = Math.min(fu, 1 - fu);
    const warp = fbm(0, u * 0.3, v, 3, 3, pi * 0.17);
    const grain = fbm(2, u * 0.5 + pi * 0.13, v, 16, 3, 0.1, 0.2);
    const rings = 0.5 + 0.5 * Math.sin((u * 22 + warp * 8 + grain * 5) * Math.PI);
    const fine = fbm(3, u, v, 44, 2);
    const tone = 0.82 + hash(pi, 1, 9) * 0.28;
    let l = tone + (rings - 0.5) * 0.16 + (grain - 0.5) * 0.22 + (fine - 0.5) * 0.08;
    if (groove) l *= 0.25;
    l *= 0.9 + smooth(0, 0.12, gEdge) * 0.1;
    P.r = 84 * l;
    P.g = 56 * l;
    P.b = 38 * l;
    P.h = groove ? 0.12 : 0.5 + smooth(0, 0.16, gEdge) * 0.12 + (rings - 0.5) * 0.08 + (grain - 0.5) * 0.12;
    P.rg = groove ? 0.75 : clamp(0.42 + (fine - 0.5) * 0.12 + (1 - rings) * 0.08, 0.25, 0.7);
  });
}

function genAcousticCeiling(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const n = 4;
    const gx = u * n;
    const gy = v * n;
    const ti = Math.floor(gx);
    const tj = Math.floor(gy);
    const fx = gx - ti;
    const fy = gy - tj;
    const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
    const bar = edge < 0.06 ? 1 : 0;
    const tileTone = hash(ti, tj, 61);
    const fissure = fbm(1, u, v, 28, 2, ti * 0.11, tj * 0.17);
    const pinhole = hash(u * 384, v * 384, 67) > 0.9 ? 1 : 0;
    const stainN = Math.max(0, fbm(2, u, v, 2, 3, 0.15, 0.5) - 0.54) * 2.2;
    const fine = fbm(3, u, v, 60, 2);
    const sag = Math.sin(fx * Math.PI) * Math.sin(fy * Math.PI);
    if (bar) {
      const m = 84 + fine * 20;
      P.r = m;
      P.g = m;
      P.b = m - 6;
      P.h = 0.72;
      P.rg = 0.55;
      P.mt = 0.2;
      return;
    }
    let r = 166 + (tileTone - 0.5) * 18 + (fine - 0.5) * 12 + (fissure - 0.5) * 26;
    let g = 162 + (tileTone - 0.5) * 17 + (fine - 0.5) * 12 + (fissure - 0.5) * 26;
    let b = 148 + (tileTone - 0.5) * 15 + (fine - 0.5) * 11 + (fissure - 0.5) * 24;
    r = r * (1 - stainN * 0.26) - pinhole * 30;
    g = g * (1 - stainN * 0.3) - pinhole * 30;
    b = b * (1 - stainN * 0.4) - pinhole * 26;
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.34 + sag * 0.1 + (fissure - 0.5) * 0.2 - pinhole * 0.34;
    P.rg = clamp(0.94 - pinhole * 0.04, 0.8, 0.98);
  });
}

function genCeilingConcrete(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 2, 4, 0.3, 0.1);
    const mid = fbm(1, u, v, 8, 3, 0.2, 0.4);
    const fine = fbm(2, u, v, 44, 2);
    const stain = Math.max(0, fbm(3, u, v, 3, 3, 0.5, 0.3) - 0.55) * 2.0;
    const ridge = ridged(4, u, v, 5, 3, 0.1, 0.6);
    const crack = smooth(0.9, 0.997, ridge);
    const seam = (v * 2) % 1 < 0.02 ? 1 : 0;
    let l = 82 * (0.72 + big * 0.36 + (mid - 0.5) * 0.28 + (fine - 0.5) * 0.12);
    l *= 1 - stain * 0.3 - crack * 0.35 - seam * 0.3;
    P.r = l * 1.02;
    P.g = l;
    P.b = l * 0.96;
    P.h = 0.5 + (mid - 0.5) * 0.28 + (fine - 0.5) * 0.2 - crack * 0.34 - seam * 0.26;
    P.rg = clamp(0.86 + (fine - 0.5) * 0.1, 0.6, 0.96);
  });
}

function genLampDiffuser(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const cell = 16;
    const fx = (u * cell) % 1;
    const fy = (v * cell) % 1;
    const pyramid = 1 - Math.abs(fx - 0.5) * 2 * (1 - Math.abs(fy - 0.5) * 2);
    const grid = Math.max(Math.abs(fx - 0.5), Math.abs(fy - 0.5));
    const dirt = fbm(1, u, v, 3, 2, 0.2, 0.4);
    const fine = fbm(2, u, v, 40, 2);
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const fall = smooth(0.0, 0.14, edge);
    let b = (226 + pyramid * 22) * (0.78 + dirt * 0.3) * (0.82 + fall * 0.18) - (grid > 0.46 ? 26 : 0) + (fine - 0.5) * 8;
    P.r = b;
    P.g = b * 0.99;
    P.b = b * 0.93;
    P.h = 0.4 + pyramid * 0.3;
    P.rg = 0.34;
  });
}

function genLampTube(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const band = Math.sin(v * Math.PI) * 0.5 + 0.5;
    const fine = fbm(1, u, v, 30, 2);
    const l = 226 + band * 20 + (fine - 0.5) * 8;
    P.r = l;
    P.g = l;
    P.b = l * 0.95;
    P.h = 0.5 + band * 0.3;
    P.rg = 0.22;
  });
}

// ── wood, metal and fabric ─────────────────────────────────────────────────

function genWood(seed: number, r0: number, g0: number, b0: number, contrast: number, grainScale: number): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const warp = fbm(0, u, v, 3, 3, seed * 0.1);
    const grain = fbm(2, u * 0.35, v, grainScale, 3, 0.11, seed * 0.2);
    const rings = 0.5 + 0.5 * Math.sin((u * 13 + warp * 9 + grain * 5) * Math.PI);
    const fine = fbm(3, u, v, 44, 2);
    const knots = Math.max(0, 1 - Math.abs(fbm(4, u, v, 5, 2, seed * 0.13, 0.4) - 0.5) * 16);
    const tone = 0.82 + grain * 0.3;
    const l = tone + (rings - 0.5) * contrast + (fine - 0.5) * 0.1 - knots * 0.25;
    P.r = r0 * l;
    P.g = g0 * l;
    P.b = b0 * l;
    P.h = 0.5 + (rings - 0.5) * 0.2 + (fine - 0.5) * 0.16 - knots * 0.1;
    P.rg = clamp(0.42 + (fine - 0.5) * 0.14 + (1 - rings) * 0.06 + knots * 0.1, 0.28, 0.72);
  });
}

function genDoorPaint(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 3, 3, 0.1, 0.2);
    const fine = fbm(1, u, v, 46, 2);
    const scuff = Math.max(0, fbm(2, u, v, 5, 8, 0.3, 0.4) - 0.58) * 1.9;
    const low = Math.max(0, v - 0.66) * 2.4;
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const edgeWear = smooth(0.06, 0.0, edge) * (0.5 + 0.5 * fbm(3, u, v, 18, 2));
    const chipN = fbm(4, u, v, 12, 2, 0.4, 0.1);
    const chip = smooth(0.68, 0.74, chipN) * 0.7 + edgeWear * 0.5;
    let r = 66 + big * 16 + (fine - 0.5) * 7;
    let g = 90 + big * 17 + (fine - 0.5) * 7;
    let b = 92 + big * 17 + (fine - 0.5) * 7;
    r = r * (1 - low * 0.24) + scuff * 24;
    g = g * (1 - low * 0.24) + scuff * 25;
    b = b * (1 - low * 0.24) + scuff * 24;
    const c = Math.min(0.85, chip);
    r = mix(r, 104, c);
    g = mix(g, 96, c);
    b = mix(b, 84, c);
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.5 + (fine - 0.5) * 0.2 - scuff * 0.08 + c * 0.1;
    P.rg = clamp(0.4 + scuff * 0.2 + c * 0.3 + low * 0.12, 0.28, 0.85);
    P.mt = c * 0.6;
  });
}

function genMetalSteel(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const brush = fbm(0, u, v * 1.0, 3, 3, 0.1, 0.2);
    const brushFine = fbm(1, u * 2.2, v, 40, 2);
    const big = fbm(2, u, v, 2, 3, 0.3, 0.6);
    const smudge = Math.max(0, fbm(3, u, v, 3, 3, 0.5, 0.1) - 0.56) * 1.8;
    let l = 156 + (brush - 0.5) * 26 + (brushFine - 0.5) * 16 + (big - 0.5) * 14 - smudge * 26;
    P.r = l;
    P.g = l * 1.01;
    P.b = l * 1.03;
    P.h = 0.5 + (brushFine - 0.5) * 0.32;
    P.rg = clamp(0.26 + smudge * 0.2 + (big - 0.5) * 0.1 + (brushFine - 0.5) * 0.1, 0.12, 0.56);
    P.mt = clamp(0.95 - smudge * 0.25, 0.6, 1);
  });
}

function genMetalDark(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 3, 3, 0.2, 0.4);
    const fine = fbm(1, u, v, 44, 2);
    const rustN = fbm(2, u, v, 5, 3, 0.4, 0.2);
    const rust = Math.max(0, rustN - 0.58) * 2.1;
    const scratchN = fbm(3, u * 3.2, v * 0.4, 22, 2, 0.1, 0.7);
    const scratch = Math.max(0, scratchN - 0.68) * 3.2;
    let r = 48 + big * 16 + (fine - 0.5) * 7;
    let g = 52 + big * 16 + (fine - 0.5) * 7;
    let b = 56 + big * 16 + (fine - 0.5) * 7;
    r = mix(r, 118, Math.min(1, scratch * 0.5));
    g = mix(g, 120, Math.min(1, scratch * 0.5));
    b = mix(b, 122, Math.min(1, scratch * 0.5));
    r = mix(r, 96 + big * 30, Math.min(1, rust));
    g = mix(g, 52 + big * 16, Math.min(1, rust));
    b = mix(b, 28 + big * 8, Math.min(1, rust));
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.5 + (fine - 0.5) * 0.16 + rust * 0.14 - scratch * 0.06;
    P.rg = clamp(0.46 + rust * 0.3 - scratch * 0.14 + (fine - 0.5) * 0.1, 0.25, 0.9);
    P.mt = clamp(0.62 + scratch * 0.3 - rust * 0.55, 0.1, 0.95);
  });
}

function genGalvanized(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const spangle = ridged(0, u, v, 10, 3, 0.2, 0.3);
    const mid = fbm(1, u, v, 6, 3, 0.1, 0.5);
    const fine = fbm(2, u, v, 44, 2);
    const streak = fbm(3, u * 0.6, v, 18, 2, 0.3, 0.1);
    let l = 124 + (spangle - 0.5) * 34 + (mid - 0.5) * 26 + (fine - 0.5) * 10 + (streak - 0.5) * 12;
    P.r = l * 0.99;
    P.g = l * 1.0;
    P.b = l * 1.03;
    P.h = 0.5 + (spangle - 0.5) * 0.2 + (mid - 0.5) * 0.16;
    P.rg = clamp(0.4 + (fine - 0.5) * 0.2 + (mid - 0.5) * 0.14, 0.22, 0.7);
    P.mt = 0.86;
  });
}

function genGold(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const brush = fbm(0, u, v, 4, 3, 0.2, 0.1);
    const fine = fbm(1, u, v, 40, 2);
    const tarnish = Math.max(0, fbm(2, u, v, 5, 2, 0.4, 0.3) - 0.56) * 1.8;
    const l = 0.8 + brush * 0.32 + (fine - 0.5) * 0.1;
    P.r = 206 * l * (1 - tarnish * 0.3);
    P.g = 164 * l * (1 - tarnish * 0.36);
    P.b = 92 * l * (1 - tarnish * 0.3);
    P.h = 0.5 + (brush - 0.5) * 0.2;
    P.rg = clamp(0.3 + tarnish * 0.2, 0.16, 0.6);
    P.mt = clamp(1 - tarnish * 0.3, 0.6, 1);
  });
}

function genRubber(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 4, 2, 0.2, 0.4);
    const fine = fbm(1, u, v, 60, 2);
    const dust = Math.max(0, fbm(2, u, v, 5, 2, 0.1, 0.6) - 0.56) * 1.6;
    const l = 28 + big * 10 + (fine - 0.5) * 8 + dust * 18;
    P.r = l;
    P.g = l;
    P.b = l * 1.04;
    P.h = 0.5 + (fine - 0.5) * 0.3;
    P.rg = 0.84;
  });
}

function genFabric(seed: number, r0: number, g0: number, b0: number, weave: number, twill: boolean): RawLayer {
  return paint(MAT_SIZE, (u, v, x, y) => {
    const sx = (x + seed * 3) & 7;
    const sy = (y + seed * 5) & 7;
    const w = twill ? ((sx + sy) & 3) < 2 ? 0.8 : 0.2 : ((sx < 4) !== (sy < 4) ? 0.8 : 0.25);
    const big = fbm(0, u, v, 3, 3, seed * 0.1, 0.2);
    const fold = fbm(1, u, v, 4, 2, 0.3, seed * 0.17);
    const fine = fbm(2, u, v, 52, 2);
    const worn = Math.max(0, fbm(3, u, v, 4, 2, 0.4, seed * 0.2) - 0.55) * 1.8;
    const l = 0.8 + big * 0.26 + (fine - 0.5) * 0.12 + (w - 0.5) * weave * 0.34 + worn * 0.18 + (fold - 0.5) * 0.16;
    P.r = r0 * l;
    P.g = g0 * l;
    P.b = b0 * l;
    P.h = 0.5 + (w - 0.5) * weave * 0.42 + (fold - 0.5) * 0.35 + (fine - 0.5) * 0.16;
    P.rg = clamp(0.9 + worn * 0.05 + (fine - 0.5) * 0.06, 0.78, 0.98);
  });
}

function genSkin(pale: boolean): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 3, 3, 0.2, 0.1);
    const blotch = fbm(1, u, v, 6, 3, 0.4, 0.5);
    const pore = fbm(2, u, v, 64, 2);
    const fine = fbm(3, u, v, 30, 2);
    const l = 0.88 + (big - 0.5) * 0.18 + (blotch - 0.5) * 0.12 + (fine - 0.5) * 0.06;
    const redness = Math.max(0, blotch - 0.55) * 1.4;
    if (pale) {
      P.r = 188 * l - redness * 10;
      P.g = 184 * l - redness * 18;
      P.b = 180 * l - redness * 16;
    } else {
      P.r = 200 * l + redness * 14;
      P.g = 158 * l - redness * 8;
      P.b = 136 * l - redness * 8;
    }
    P.h = 0.5 + (pore - 0.5) * 0.22 + (big - 0.5) * 0.12;
    P.rg = clamp(0.52 + (fine - 0.5) * 0.12 + (blotch - 0.5) * 0.1, 0.38, 0.7);
    void pore;
  });
}

function genHair(r0: number, g0: number, b0: number): RawLayer {
  return paint(MAT_SIZE, (u, v, x, y) => {
    const strand = fbm(0, u * 2.2, v * 0.2, 10, 3, 0.2, 0.1);
    const strand2 = nz((noiseTables.length ? noiseTables : (initNoise(), noiseTables))[1], u * 36 + Math.sin(v * 12) * 0.2, v * 0.5);
    const big = fbm(2, u, v, 3, 2, 0.4, 0.3);
    const h = (x * 0.7 + y * 0.3 + strand * 60) | 0;
    const fine = hash(h, (y / 3) | 0, 9);
    const l = 0.62 + strand * 0.36 + (strand2 - 0.5) * 0.3 + big * 0.14 + (fine - 0.5) * 0.16;
    P.r = r0 * l;
    P.g = g0 * l;
    P.b = b0 * l;
    P.h = 0.5 + (strand2 - 0.5) * 0.5 + (strand - 0.5) * 0.26;
    P.rg = clamp(0.5 + (strand2 - 0.5) * 0.15, 0.35, 0.68);
  });
}

function genEyeSclera(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const fine = fbm(1, u, v, 40, 2);
    const veinN = ridged(2, u, v, 5, 2, 0.3, 0.2);
    const vein = smooth(0.86, 0.98, veinN) * smooth(0.3, 0.5, Math.abs(u - 0.5) + Math.abs(v - 0.5));
    const l = 0.92 + (fine - 0.5) * 0.08;
    P.r = 222 * l + vein * 26;
    P.g = 216 * l - vein * 60;
    P.b = 206 * l - vein * 66;
    P.h = 0.5 + (fine - 0.5) * 0.08;
    P.rg = 0.12;
  });
}

function genEyeIris(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const dx = u - 0.5;
    const dy = v - 0.5;
    const r = Math.hypot(dx, dy) * 2;
    const a = Math.atan2(dy, dx);
    const fibers = 0.5 + 0.5 * Math.sin(a * 46 + fbm(0, u, v, 8, 2) * 14);
    const fibers2 = fbm(1, u, v, 30, 2, 0.2, 0.4);
    const pupil = smooth(0.38, 0.33, r);
    const limbal = smooth(0.72, 0.98, r);
    let l = 0.72 + fibers * 0.3 + (fibers2 - 0.5) * 0.3;
    l *= 1 - limbal * 0.72;
    let R = 124 * l;
    let G = 84 * l;
    let B = 42 * l;
    const p = pupil;
    R = mix(R, 6, p);
    G = mix(G, 5, p);
    B = mix(B, 5, p);
    P.r = R;
    P.g = G;
    P.b = B;
    P.h = 0.5 + (fibers - 0.5) * 0.15;
    P.rg = 0.06;
  });
}

function genLip(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const line = Math.sin(u * Math.PI * 40 + fbm(0, u, v, 6, 2) * 6) * 0.5 + 0.5;
    const big = fbm(1, u, v, 4, 2, 0.2, 0.3);
    const l = 0.8 + big * 0.26 + (line - 0.5) * 0.12;
    P.r = 156 * l;
    P.g = 94 * l;
    P.b = 90 * l;
    P.h = 0.5 + (line - 0.5) * 0.3;
    P.rg = 0.42;
  });
}

function genLeather(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const crease = ridged(0, u, v, 6, 3, 0.2, 0.1);
    const fine = fbm(1, u, v, 48, 2);
    const scuff = Math.max(0, fbm(2, u, v, 5, 2, 0.3, 0.5) - 0.58) * 1.8;
    const l = 0.8 + (fine - 0.5) * 0.2 + scuff * 0.35;
    P.r = (42 + scuff * 20) * l;
    P.g = (34 + scuff * 16) * l;
    P.b = (30 + scuff * 12) * l;
    P.h = 0.5 + (crease - 0.5) * 0.34 + (fine - 0.5) * 0.24;
    P.rg = clamp(0.36 + scuff * 0.3 + (fine - 0.5) * 0.1, 0.24, 0.72);
  });
}

// ── screens, signs, papers (canvas-drawn) ───────────────────────────────────

function genScreenGreen(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#04140d');
    g.addColorStop(0.5, '#03100c');
    g.addColorStop(1, '#020a08');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Header bar.
    ctx.fillStyle = 'rgba(70,180,120,0.22)';
    ctx.fillRect(0, 0, 256, 20);
    ctx.fillStyle = 'rgba(170,255,206,0.9)';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('SUTURE TELECOM // LIGNE 0', 10, 14);
    // Terminal lines.
    for (let i = 0; i < 13; i++) {
      const y = 36 + i * 14;
      const len = 34 + hash(i, 3, 821) * 168;
      ctx.fillStyle = i === 4 ? 'rgba(196,255,218,0.95)' : `rgba(104,220,162,${0.3 + hash(i, 1, 823) * 0.5})`;
      ctx.fillRect(18, y, len, 4);
      if (hash(i, 7, 827) > 0.55) ctx.fillRect(18, y + 6, len * 0.42, 2);
      if (i === 7) {
        ctx.fillStyle = 'rgba(190,255,214,0.9)';
        ctx.fillRect(30, y - 4, 96, 16);
        ctx.fillStyle = 'rgba(4,18,12,0.96)';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('LIGNE 0', 40, y + 8);
        ctx.fillStyle = 'rgba(104,220,162,0.4)';
      }
    }
    // Waveform strip.
    ctx.strokeStyle = 'rgba(120,235,180,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 0; x <= 220; x += 2) {
      const y = 226 + Math.sin(x * 0.22) * 5 * Math.sin(x * 0.031) + (hash(x, 5, 31) - 0.5) * 2;
      if (x === 0) ctx.moveTo(18 + x, y);
      else ctx.lineTo(18 + x, y);
    }
    ctx.stroke();
    // Scanlines.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 256, 1);
    // Vignette and glass glare.
    let v = ctx.createRadialGradient(128, 118, 20, 128, 128, 190);
    v.addColorStop(0, 'rgba(180,255,224,0.14)');
    v.addColorStop(0.55, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.66)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 256, 256);
    v = ctx.createLinearGradient(0, 0, 256, 200);
    v.addColorStop(0.1, 'rgba(255,255,255,0)');
    v.addColorStop(0.32, 'rgba(255,255,255,0.07)');
    v.addColorStop(0.42, 'rgba(255,255,255,0)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 256, 256);
  });
}

function genScreenStatic(): RawLayer {
  return paint(
    MAT_SIZE,
    (u, v, x, y) => {
      const row = (y / 6) | 0;
      const n = hash(x, y, 811 + row * 13) * 58;
      const band = 0.55 + 0.45 * Math.sin(v * 9 + hash(row, 1, 5) * 6);
      P.r = n * 0.62 * band;
      P.g = n * 0.95 * band;
      P.b = n * 0.88 * band;
      P.rg = 0.18;
    },
    false,
  );
}

function genVendingFront(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#cfe6e8');
    bg.addColorStop(1, '#8fb2b8');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 256);
    // Rows of products.
    const colors = ['#b23a2e', '#d0a13a', '#2e6f8e', '#3c8a4a', '#c4622d', '#5a4a8e', '#c9c9c0', '#8a2d3a'];
    for (let row = 0; row < 4; row++) {
      const y = 16 + row * 56;
      ctx.fillStyle = 'rgba(20,30,34,0.55)';
      ctx.fillRect(8, y + 40, 240, 6);
      ctx.fillStyle = 'rgba(230,240,235,0.7)';
      ctx.fillRect(8, y + 46, 240, 4);
      for (let c = 0; c < 8; c++) {
        const x = 14 + c * 29;
        const col = colors[(c + row * 3) % colors.length];
        ctx.fillStyle = col;
        ctx.fillRect(x, y + 10, 18, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.fillRect(x + 2, y + 18, 14, 8);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(x + 13, y + 10, 5, 30);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(x + 2, y + 11, 3, 26);
      }
    }
    // Selection buttons column.
    ctx.fillStyle = '#1c2a2e';
    ctx.fillRect(0, 0, 256, 6);
    ctx.fillRect(0, 250, 256, 6);
    ctx.fillStyle = 'rgba(10,16,18,0.92)';
    ctx.fillRect(214, 252, 42, 0);
    // Glass glare.
    const gl = ctx.createLinearGradient(0, 0, 256, 180);
    gl.addColorStop(0.0, 'rgba(255,255,255,0)');
    gl.addColorStop(0.35, 'rgba(255,255,255,0.16)');
    gl.addColorStop(0.48, 'rgba(255,255,255,0.03)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, 256, 256);
    const vg = ctx.createRadialGradient(128, 128, 60, 128, 128, 190);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,10,14,0.5)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, 256, 256);
  });
}

function genPaper(seed = 901): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const fine = fbm(0, u, v, 44, 2, seed * 0.01);
    const fibre = fbm(1, u, v, 60, 1, 0.2, 0.3);
    const smudge = Math.max(0, fbm(2, u, v, 3, 2, 0.4, 0.2) - 0.52) * 1.6;
    const fox = Math.max(0, fbm(3, u, v, 7, 2, 0.1, 0.7) - 0.66) * 3.4;
    let l = 206 + (fine - 0.5) * 8 + (fibre - 0.5) * 10 - smudge * 40 - fox * 26;
    P.r = l;
    P.g = l * 0.98;
    P.b = l * 0.9;
    P.h = 0.5 + (fibre - 0.5) * 0.2 + (fine - 0.5) * 0.1;
    P.rg = 0.9;
  });
}

function genWhiteboard(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#d9d7cc';
    ctx.fillRect(0, 0, 256, 256);
    // Erased marker clouds.
    for (let i = 0; i < 26; i++) {
      const x = hash(i, 2, 1003) * 256;
      const y = hash(i, 5, 1007) * 256;
      const r = 16 + hash(i, 9, 1013) * 44;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(74,92,96,0.11)');
      g.addColorStop(1, 'rgba(74,92,96,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 44 / 44 * 2);
    }
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(26,54,102,0.8)';
    ctx.beginPath();
    ctx.moveTo(26, 48);
    ctx.lineTo(138, 48);
    ctx.moveTo(26, 70);
    ctx.lineTo(100, 70);
    ctx.moveTo(26, 92);
    ctx.lineTo(122, 92);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,32,26,0.84)';
    ctx.beginPath();
    ctx.arc(190, 76, 32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(170, 56);
    ctx.lineTo(210, 96);
    ctx.moveTo(210, 56);
    ctx.lineTo(170, 96);
    ctx.stroke();
    ctx.fillStyle = 'rgba(26,54,102,0.84)';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('LIGNE 0', 26, 138);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('NE PAS RACCROCHER', 26, 168);
    ctx.strokeStyle = 'rgba(28,28,32,0.62)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(26, 204);
    ctx.bezierCurveTo(82, 188, 142, 230, 228, 204);
    ctx.stroke();
    // Magnets.
    const cols = ['#c9463a', '#3d7fc2', '#d4a53a'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      ctx.arc(36 + i * 22, 228, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    // Aluminium frame.
    ctx.strokeStyle = '#565e60';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(9, 9, 238, 238);
  });
}

function genLeaf(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const midrib = 1 - smooth(0.0, 0.045, Math.abs(u - 0.5));
    const lateral = 0.5 + 0.5 * Math.sin((v * 7 + Math.abs(u - 0.5) * 5) * Math.PI * 2);
    const vein = Math.max(midrib, lateral * (1 - smooth(0, 0.6, Math.abs(u - 0.5))) * 0.6);
    const big = fbm(0, u, v, 4, 3, 0.2, 0.3);
    const fine = fbm(1, u, v, 44, 2);
    const light = vein * 34;
    const spot = Math.max(0, fbm(2, u, v, 8, 2, 0.5, 0.1) - 0.68) * 3;
    P.r = 28 + big * 22 + light * 1.0 + (fine - 0.5) * 12 + spot * 50;
    P.g = 64 + big * 32 + light * 1.3 + (fine - 0.5) * 16 + spot * 20;
    P.b = 30 + big * 14 + light * 0.6 + (fine - 0.5) * 8;
    P.h = 0.5 + vein * 0.34 + (fine - 0.5) * 0.2 + (big - 0.5) * 0.2;
    P.rg = 0.5;
  });
}

function genPot(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 4, 3, 0.2, 0.1);
    const fine = fbm(1, u, v, 40, 2);
    const streak = fbm(2, u, v, 12, 2, 0.1, 0.4);
    const mineral = Math.max(0, fbm(3, u, v, 5, 2, 0.3, 0.6) - 0.56) * 1.8;
    const l = 0.76 + big * 0.34 + (fine - 0.5) * 0.14 + (streak - 0.5) * 0.2 + mineral * 0.24;
    P.r = 122 * l;
    P.g = 74 * l;
    P.b = 52 * l;
    P.h = 0.5 + (fine - 0.5) * 0.26 + (big - 0.5) * 0.2;
    P.rg = 0.84;
  });
}

function genCardboard(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const corr = 0.5 + 0.5 * Math.sin(u * 64 * Math.PI * 2);
    const big = fbm(0, u, v, 4, 3, 0.1, 0.2);
    const fine = fbm(1, u, v, 40, 2);
    const tape = Math.abs(u - 0.5) < 0.055 ? 1 : 0;
    const label = v > 0.3 && v < 0.48 && u > 0.58 && u < 0.86 ? 1 : 0;
    const stain = Math.max(0, fbm(2, u, v, 5, 2, 0.3, 0.5) - 0.56) * 1.7;
    const l = 0.8 + big * 0.3 + (corr - 0.5) * 0.06 + (fine - 0.5) * 0.1 - stain * 0.24;
    if (tape) {
      const tl = 0.92 + (fine - 0.5) * 0.1;
      P.r = 132 * tl;
      P.g = 108 * tl;
      P.b = 74 * tl;
      P.h = 0.62 + (corr - 0.5) * 0.05;
      P.rg = 0.42;
      return;
    }
    if (label) {
      P.r = 208 + (fine - 0.5) * 10;
      P.g = 202 + (fine - 0.5) * 10;
      P.b = 184 + (fine - 0.5) * 10;
      P.h = 0.56;
      P.rg = 0.86;
      return;
    }
    P.r = 126 * l;
    P.g = 98 * l;
    P.b = 68 * l;
    P.h = 0.48 + (corr - 0.5) * 0.2 + (fine - 0.5) * 0.16;
    P.rg = 0.9;
  });
}

function genPlasticWhite(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 4, 3, 0.1, 0.3);
    const fine = fbm(1, u, v, 46, 2);
    const grime = Math.max(0, fbm(2, u, v, 5, 2, 0.5, 0.2) - 0.54) * 1.8;
    const scratchN = fbm(3, u * 2.5, v * 0.4, 22, 2, 0.2, 0.6);
    const scratch = Math.max(0, scratchN - 0.68) * 3;
    let l = 174 + (big - 0.5) * 18 + (fine - 0.5) * 6 - grime * 36 - scratch * 30;
    P.r = l;
    P.g = l * 1.01;
    P.b = l * 0.97;
    P.h = 0.5 + (fine - 0.5) * 0.2 - scratch * 0.16;
    P.rg = clamp(0.3 + grime * 0.26 + scratch * 0.3, 0.18, 0.76);
  });
}

function genGlassWindow(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const streak = fbm(0, u, v, 18, 3, 0.1, 0.2);
    const clouds = fbm(1, u, v, 3, 3, 0.3, 0.4);
    const runnel = smooth(0.62, 0.8, fbm(2, u * 1.0, v * 0.25, 10, 2, 0.5, 0.3));
    // Droplets.
    const cx = Math.floor(u * 26);
    const cy = Math.floor(v * 26);
    const hx = (hash(cx, cy, 1707) - 0.5) * 0.6 + 0.5;
    const hy = (hash(cx, cy, 1711) - 0.5) * 0.6 + 0.5;
    const dr = hash(cx, cy, 1713);
    const dd = Math.hypot((u * 26 - cx - hx) * 0.7, (v * 26 - cy - hy) * 2.4);
    const drop = dr > 0.55 ? Math.max(0, 1 - dd / (0.16 + dr * 0.14)) : 0;
    let r = 6 + clouds * 10 + streak * 6;
    let g = 12 + clouds * 16 + streak * 10;
    let b = 22 + clouds * 24 + streak * 16;
    r += runnel * 8 + drop * 40;
    g += runnel * 12 + drop * 52;
    b += runnel * 16 + drop * 64;
    // Distant street lights blurred behind wet glass.
    const lamp = Math.max(0, 1 - Math.hypot((u - 0.3) * 2.4, (v - 0.74) * 3.4) * 1.8) + Math.max(0, 1 - Math.hypot((u - 0.68) * 3, (v - 0.7) * 3.8) * 2.2) * 0.7;
    r += lamp * 74;
    g += lamp * 46;
    b += lamp * 18;
    // Faint reflection band.
    const band = Math.max(0, 1 - Math.abs(u * 1.3 - v * 0.9 - 0.1) * 5);
    r += band * 14;
    g += band * 18;
    b += band * 22;
    P.r = r;
    P.g = g;
    P.b = b;
    P.h = 0.45 + drop * 0.3 + (streak - 0.5) * 0.12;
    P.rg = clamp(0.05 + runnel * 0.05 + drop * 0.04, 0.04, 0.26);
  });
}

function genMirror(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const smudge = fbm(0, u, v, 4, 3, 0.2, 0.1);
    const fine = fbm(1, u, v, 54, 2);
    const edge = Math.min(u, 1 - u, v, 1 - v);
    const oxid = smooth(0.07, 0.0, edge) * (0.5 + 0.5 * fbm(2, u, v, 14, 2));
    const grad = 1 - Math.abs(v - 0.38) * 0.75;
    const l = 78 + grad * 46 + (smudge - 0.5) * 26 + (fine - 0.5) * 6 - oxid * 52;
    P.r = l * 0.82 + oxid * 40;
    P.g = l * 0.96 + oxid * 22;
    P.b = l * 1.04;
    P.h = 0.5 + (fine - 0.5) * 0.06;
    P.rg = clamp(0.04 + oxid * 0.4 + Math.max(0, smudge - 0.52) * 0.4, 0.03, 0.6);
    P.mt = clamp(0.96 - oxid * 0.5, 0.2, 1);
  });
}

function genClockFace(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#0b0f11';
    ctx.fillRect(0, 0, 256, 256);
    const rim = ctx.createRadialGradient(150, 110, 20, 128, 128, 128);
    rim.addColorStop(0, '#565e60');
    rim.addColorStop(1, '#22282a');
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(128, 128, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d2ccba';
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.fill();
    // Subtle dial rings.
    ctx.strokeStyle = 'rgba(60,64,62,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#23282a';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const major = i % 5 === 0;
      ctx.save();
      ctx.translate(128 + Math.cos(a) * (major ? 90 : 98), 128 + Math.sin(a) * (major ? 90 : 98));
      ctx.rotate(a);
      ctx.fillRect(-(major ? 10 : 4), -2, major ? 20 : 8, major ? 5 : 2);
      ctx.restore();
    }
    ctx.strokeStyle = '#14181a';
    ctx.lineCap = 'round';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + 50, 128 + 28);
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 + 13, 128 - 80);
    ctx.stroke();
    ctx.strokeStyle = '#9e2e24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 128);
    ctx.lineTo(128 - 28, 128 - 62);
    ctx.stroke();
    ctx.fillStyle = '#14181a';
    ctx.beginPath();
    ctx.arc(128, 128, 7, 0, Math.PI * 2);
    ctx.fill();
    // Glass glare.
    let g = ctx.createLinearGradient(40, 30, 200, 220);
    g.addColorStop(0.1, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.3, 'rgba(255,255,255,0.02)');
    g.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(128, 128, 110, 0, Math.PI * 2);
    ctx.fill();
    g = ctx.createRadialGradient(110, 100, 10, 128, 128, 160);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  });
}

function genExitSign(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#06200f';
    ctx.fillRect(0, 0, 256, 256);
    const glow = ctx.createRadialGradient(128, 128, 10, 128, 128, 150);
    glow.addColorStop(0, 'rgba(52,150,86,0.5)');
    glow.addColorStop(1, 'rgba(4,24,12,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#d2ffe0';
    ctx.font = 'bold 66px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SORTIE', 128, 100);
    ctx.beginPath();
    ctx.moveTo(48, 178);
    ctx.lineTo(148, 178);
    ctx.lineTo(148, 152);
    ctx.lineTo(214, 190);
    ctx.lineTo(148, 228);
    ctx.lineTo(148, 202);
    ctx.lineTo(48, 202);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(180,255,205,0.6)';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 240);
  });
}

function genPhoto(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#b9a888');
    g.addColorStop(1, '#5c5140');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    // Distant house.
    ctx.fillStyle = 'rgba(88,74,56,0.55)';
    ctx.fillRect(20, 84, 70, 90);
    ctx.beginPath();
    ctx.moveTo(14, 86);
    ctx.lineTo(55, 56);
    ctx.lineTo(96, 86);
    ctx.closePath();
    ctx.fill();
    const figure = (x: number, h: number, tone: string) => {
      ctx.fillStyle = tone;
      ctx.beginPath();
      ctx.arc(x, 256 - h + 20, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(x - 32, 256);
      ctx.quadraticCurveTo(x - 28, 256 - h + 40, x, 256 - h + 36);
      ctx.quadraticCurveTo(x + 28, 256 - h + 40, x + 32, 256);
      ctx.closePath();
      ctx.fill();
    };
    figure(80, 140, '#3b3227');
    figure(172, 146, '#42382c');
    figure(128, 88, '#4f4232');
    // Grain and scratches.
    ctx.fillStyle = 'rgba(225,208,170,0.12)';
    for (let i = 0; i < 90; i++) {
      const s = hash(i, 1, 55);
      ctx.fillRect(hash(i, 2, 57) * 256, hash(i, 3, 59) * 256, 2 + s * 12, 1);
    }
    ctx.strokeStyle = 'rgba(230,220,195,0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(30, 220);
    ctx.lineTo(210, 60);
    ctx.stroke();
    ctx.strokeStyle = '#cfc5aa';
    ctx.lineWidth = 14;
    ctx.strokeRect(4, 4, 248, 248);
    const v = ctx.createRadialGradient(128, 128, 70, 128, 128, 190);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 256, 256);
  });
}

function genPanelGrey(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 256, 256);
    g.addColorStop(0, '#7f888a');
    g.addColorStop(0.5, '#646d6f');
    g.addColorStop(1, '#4d5658');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1c2123';
    ctx.fillRect(18, 20, 220, 216);
    ctx.strokeStyle = '#7d8789';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 20, 220, 216);
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 4; col++) {
        const x = 36 + col * 50;
        const y = 40 + row * 32;
        ctx.fillStyle = '#0c1012';
        ctx.fillRect(x - 12, y - 12, 24, 24);
        const on = (row === 1 && col === 2) || (row === 3 && col === 0) || (row === 4 && col === 3);
        ctx.fillStyle = on ? '#d8c36a' : '#2a3133';
        ctx.fillRect(x - 8, y - 9, 16, 9);
        ctx.fillStyle = on ? '#ff6a48' : '#6dffa6';
        ctx.beginPath();
        ctx.arc(x, y + 7, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#d6c36d';
    ctx.fillRect(30, 214, 98, 15);
    ctx.fillStyle = '#221f16';
    ctx.font = 'bold 11px monospace';
    ctx.fillText('DANGER 400V', 34, 225);
    const sh = ctx.createLinearGradient(0, 20, 256, 240);
    sh.addColorStop(0, 'rgba(255,255,255,0.12)');
    sh.addColorStop(0.4, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, 256, 256);
  });
}

const SIGN_EXTRA = ['SORTIE', 'POSTE 04', 'NE PAS ENTRER', 'LIGNE 0'];

export function signLabels(): string[] {
  const set = new Set<string>();
  for (const r of Object.values(ROOMS)) for (const d of r.doors) set.add(d.label);
  for (const s of SIGN_EXTRA) set.add(s);
  return [...set].slice(0, 16);
}

function genSignSheet(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#0a0e0f';
    ctx.fillRect(0, 0, 256, 256);
    const labels = signLabels();
    const rows = 16;
    const h = 256 / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * h;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, '#3a4646');
      g.addColorStop(0.5, '#283232');
      g.addColorStop(1, '#1a2222');
      ctx.fillStyle = g;
      ctx.fillRect(0, y, 256, h);
      ctx.fillStyle = 'rgba(224,232,226,0.3)';
      ctx.fillRect(4, y + 1, 248, 1);
      ctx.fillStyle = '#e2e3d2';
      ctx.font = 'bold 13px "Arial Narrow", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = labels[i] ?? ['COULOIR', 'ACCUEIL', 'BUREAU', 'SORTIE', 'ARCHIVES', 'SANITAIRES', 'SURVEILLANCE', 'REPOS'][i % 8];
      ctx.fillText(label, 128, y + h / 2 + 1);
    }
  });
}

// ── v4.0 wall dressing: posters, notices, dispatch screen ───────────────────

function posterGrime(ctx: CanvasRenderingContext2D, seed: number): void {
  // Fold creases, damp corners and pin shadows shared by every paper poster.
  ctx.strokeStyle = 'rgba(30,26,20,0.16)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 256);
  ctx.stroke();
  const edge = ctx.createLinearGradient(0, 0, 0, 256);
  edge.addColorStop(0, 'rgba(20,16,10,0.34)');
  edge.addColorStop(0.12, 'rgba(20,16,10,0.02)');
  edge.addColorStop(0.86, 'rgba(20,16,10,0.04)');
  edge.addColorStop(1, 'rgba(20,16,10,0.36)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) {
    const x = hash(i, seed, 331) * 256;
    const y = hash(i, seed, 337) * 256;
    const r = 1 + hash(i, seed, 339) * 3;
    ctx.fillStyle = `rgba(60,44,26,${0.04 + hash(i, seed, 341) * 0.05})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const [tx, ty, rot] of [
    [8, 8, -0.5],
    [248, 8, 0.5],
    [8, 248, 0.5],
    [248, 248, -0.5],
  ] as [number, number, number][]) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(rot);
    ctx.fillStyle = 'rgba(196,182,140,0.62)';
    ctx.fillRect(-17, -6, 34, 12);
    ctx.restore();
  }
}

function genPoster911(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#d8cdb6';
    ctx.fillRect(0, 0, 256, 256);
    // White paper margin.
    ctx.strokeStyle = 'rgba(40,34,26,0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 248);
    // Red emergency band.
    const band = ctx.createLinearGradient(0, 14, 0, 76);
    band.addColorStop(0, '#a52a20');
    band.addColorStop(1, '#7d1913');
    ctx.fillStyle = band;
    ctx.fillRect(14, 14, 228, 60);
    ctx.fillStyle = '#f4ead6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 46px Georgia, "Times New Roman", serif';
    ctx.fillText('911', 86, 46);
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText('URGENCES', 180, 36);
    ctx.font = 'bold 9px Arial, sans-serif';
    ctx.fillStyle = '#f0c9a0';
    ctx.fillText('24 H / 24', 180, 53);
    // Headline.
    ctx.fillStyle = '#1c1d1c';
    ctx.font = 'bold 22px Georgia, "Times New Roman", serif';
    ctx.fillText('UNE URGENCE ?', 128, 104);
    ctx.fillStyle = '#8b2019';
    ctx.font = 'bold 26px Georgia, "Times New Roman", serif';
    ctx.fillText('UN SEUL NUMÉRO.', 128, 132);
    // Stylised handset.
    ctx.save();
    ctx.translate(128, 172);
    ctx.strokeStyle = '#1c1d1c';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 21, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.fillStyle = '#1c1d1c';
    ctx.beginPath();
    ctx.ellipse(-19, -3, 9, 12, -0.5, 0, Math.PI * 2);
    ctx.ellipse(19, -3, 9, 12, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#26282a';
    ctx.font = '10px Arial, sans-serif';
    ctx.fillText('Ne raccrochez jamais avant d’avoir transmis', 128, 208);
    ctx.fillText('l’adresse et la nature de l’urgence.', 128, 221);
    // Footer seal.
    ctx.fillStyle = '#17242b';
    ctx.fillRect(14, 232, 228, 22);
    ctx.fillStyle = '#d8cdb6';
    ctx.font = 'bold 9px Arial, sans-serif';
    ctx.fillText('CENTRE 911 DE BELLGRAVE — SERVICE PUBLIC', 128, 243.5);
    posterGrime(ctx, 11);
  });
}

function genPosterNotice(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#d5cfbf';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(30,34,34,0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.fillStyle = '#17252b';
    ctx.fillRect(14, 14, 228, 54);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8dcc4';
    ctx.font = 'bold 12px Arial, sans-serif';
    ctx.fillText('CENTRE 911 DE BELLGRAVE', 24, 31);
    ctx.fillStyle = '#e0ac69';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('CONSIGNE DE NUIT — POSTE 04', 24, 50);
    ctx.fillStyle = '#20272a';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText('PROCÉDURE 911', 24, 90);
    ctx.fillStyle = '#9a8f7a';
    ctx.fillRect(24, 100, 208, 1.5);
    const rules = [
      ['01', 'Décrocher en moins de trois sonneries.'],
      ['02', 'Ne jamais laisser une ligne 0 ouverte.'],
      ['03', 'Noter l’adresse avant de transférer.'],
      ['04', 'Transmettre la fiche 911 au superviseur.'],
    ];
    rules.forEach(([num, text], i) => {
      const y = 118 + i * 22;
      ctx.fillStyle = '#8b2019';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(num, 24, y);
      ctx.fillStyle = '#252a2b';
      ctx.font = '10.5px Arial, sans-serif';
      ctx.fillText(text, 46, y);
    });
    // Red stamp.
    ctx.save();
    ctx.translate(190, 190);
    ctx.rotate(-0.22);
    ctx.strokeStyle = 'rgba(150,36,28,0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(150,36,28,0.78)';
    ctx.textAlign = 'center';
    ctx.font = 'bold 10px Arial, sans-serif';
    ctx.fillText('UNITÉ', 0, -5);
    ctx.fillText('DE NUIT', 0, 7);
    ctx.restore();
    ctx.fillStyle = '#4b4a44';
    ctx.font = 'italic 10px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('R. Kessler — supervision', 24, 222);
    posterGrime(ctx, 23);
  });
}

function genScreenCentral(): RawLayer {
  return drawn(MAT_SIZE, (ctx) => {
    ctx.fillStyle = '#04121a';
    ctx.fillRect(0, 0, 256, 256);
    const glow = ctx.createRadialGradient(128, 120, 20, 128, 120, 190);
    glow.addColorStop(0, 'rgba(40,130,150,0.28)');
    glow.addColorStop(1, 'rgba(4,18,26,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0c2a31';
    ctx.fillRect(10, 10, 236, 26);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffbf66';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('CENTRE 911 — FILE D’APPEL', 18, 23);
    ctx.fillStyle = '#7fd6c8';
    ctx.font = '9px monospace';
    ctx.fillText('POSTE 04', 198, 23);
    // Column headers.
    ctx.fillStyle = '#4d8c8a';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('LIGNE', 18, 48);
    ctx.fillText('APPELANT', 62, 48);
    ctx.fillText('HEURE', 152, 48);
    ctx.fillText('ÉTAT', 198, 48);
    ctx.fillStyle = '#1f4b52';
    ctx.fillRect(14, 55, 228, 1);
    const rows = [
      ['L01', 'ACCUEIL', '01:12', 'TERMINÉ'],
      ['L02', '—', '—', 'LIBRE'],
      ['L03', 'ARCHIVES', '00:47', 'ATTENTE'],
      ['L04', 'LIGNE 0', '00:00', 'SONNE'],
      ['L05', 'REPOS', '02:03', 'TRANSFERT'],
      ['L06', '—', '—', 'LIBRE'],
    ];
    rows.forEach((r, i) => {
      const y = 70 + i * 22;
      const hot = i === 3;
      if (hot) {
        ctx.fillStyle = 'rgba(224,172,105,0.24)';
        ctx.fillRect(12, y - 9, 232, 18);
        ctx.fillStyle = '#ffbf66';
      } else {
        ctx.fillStyle = i % 2 === 0 ? '#8fc7bf' : '#6fa9a2';
      }
      ctx.font = `${hot ? 'bold ' : ''}10px monospace`;
      ctx.fillText(r[0], 18, y);
      ctx.fillText(r[1], 62, y);
      ctx.fillText(r[2], 152, y);
      ctx.fillStyle = hot ? '#ffd9a0' : r[3] === 'LIBRE' ? '#3f6a68' : '#7fd6c8';
      ctx.fillText(r[3], 190, y);
    });
    // Signal strip.
    ctx.strokeStyle = '#4fb3a8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = 16; x <= 240; x += 4) {
      const amp = (Math.sin(x * 0.21) * 0.5 + Math.sin(x * 0.63 + 1.3) * 0.3) * (x > 150 ? 9 : 3.5);
      const y = 222 + amp;
      if (x === 16) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = '#ff6a58';
    ctx.beginPath();
    ctx.arc(18, 244, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c85548';
    ctx.font = 'bold 9px monospace';
    ctx.fillText('LIGNE 0 OUVERTE', 27, 244.5);
    ctx.fillStyle = '#4d8c8a';
    ctx.textAlign = 'right';
    ctx.fillText('OPÉRATEUR 911 · NUIT', 244, 244.5);
    // Glass reflection + scanlines.
    const refl = ctx.createLinearGradient(0, 0, 256, 140);
    refl.addColorStop(0, 'rgba(180,230,240,0.13)');
    refl.addColorStop(0.35, 'rgba(180,230,240,0.02)');
    refl.addColorStop(1, 'rgba(180,230,240,0)');
    ctx.fillStyle = refl;
    ctx.fillRect(0, 0, 256, 140);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < 256; y += 3) ctx.fillRect(0, y, 256, 1);
    const vig = ctx.createRadialGradient(128, 128, 90, 128, 128, 185);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.5)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 256, 256);
  });
}

// ── decals (alpha) ──────────────────────────────────────────────────────────

function genDecalBlood(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      const blob = (x: number, y: number, r: number, a: number) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(82,8,8,${a})`);
        g.addColorStop(0.62, `rgba(52,5,5,${a * 0.94})`);
        g.addColorStop(0.88, `rgba(30,3,3,${a * 0.62})`);
        g.addColorStop(1, 'rgba(20,2,2,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, y, r, r * (0.7 + hash(x | 0, y | 0, 3) * 0.3), hash(x | 0, y | 0, 5) * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      };
      ctx.fillStyle = 'rgba(60,6,6,0.2)';
      ctx.fillRect(0, 0, 256, 256);
      ctx.clearRect(0, 0, 256, 256);
      blob(128, 130, 84, 0.96);
      blob(90, 96, 44, 0.82);
      blob(176, 154, 48, 0.78);
      blob(140, 190, 34, 0.62);
      for (let i = 0; i < 36; i++) {
        const a = hash(i, 1, 21) * Math.PI * 2;
        const d = 76 + hash(i, 2, 23) * 50;
        blob(128 + Math.cos(a) * d, 130 + Math.sin(a) * d * 0.85, 3 + hash(i, 3, 25) * 13, 0.45 + hash(i, 4, 27) * 0.5);
      }
      ctx.strokeStyle = 'rgba(58,6,6,0.8)';
      for (let i = 0; i < 8; i++) {
        ctx.lineWidth = 2 + hash(i, 5, 29) * 5;
        ctx.beginPath();
        const x = 54 + hash(i, 6, 31) * 156;
        const y = 150 + hash(i, 7, 33) * 48;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (hash(i, 8, 35) - 0.5) * 22, y + 20 + hash(i, 9, 37) * 46);
        ctx.stroke();
      }
    },
    true,
  );
}

function genDecalHand(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      ctx.fillStyle = 'rgba(70,8,8,0.9)';
      ctx.save();
      ctx.translate(128, 152);
      ctx.rotate(-0.24);
      ctx.beginPath();
      ctx.ellipse(0, 10, 42, 50, 0, 0, Math.PI * 2);
      ctx.fill();
      const fingers = [
        [-30, -26, -14, 74],
        [-12, -40, -4, 86],
        [8, -42, 8, 84],
        [26, -30, 22, 72],
      ];
      for (const [x, y, ang, len] of fingers) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((ang * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, -len / 2, 11, len / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(-46, 8);
      ctx.rotate(-0.9);
      ctx.beginPath();
      ctx.ellipse(0, -30, 13, 35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.restore();
      for (let i = 0; i < 14; i++) {
        ctx.strokeStyle = `rgba(58,6,6,${0.16 + hash(i, 2, 77) * 0.36})`;
        ctx.lineWidth = 3 + hash(i, 3, 79) * 8;
        ctx.beginPath();
        const x = 66 + hash(i, 4, 81) * 136;
        const y = 88 + hash(i, 5, 83) * 124;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (hash(i, 6, 85) - 0.5) * 30, y + 22 + hash(i, 7, 87) * 44);
        ctx.stroke();
      }
    },
    true,
  );
}

function genDecalScrawl(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      ctx.fillStyle = 'rgba(78,10,10,0.92)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(-0.06);
      ctx.font = 'bold 46px "Arial Narrow", Arial, sans-serif';
      ctx.fillText('RÉPONDS', 0, -64);
      ctx.font = 'bold 34px "Arial Narrow", Arial, sans-serif';
      ctx.fillText('POSTE 04', 4, 2);
      ctx.font = 'bold 40px "Arial Narrow", Arial, sans-serif';
      ctx.fillText('IL ATTEND', -2, 64);
      ctx.strokeStyle = 'rgba(58,7,7,0.72)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const x = -84 + i * 34 + hash(i, 1, 41) * 12;
        const y = 10 + hash(i, 2, 43) * 52;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (hash(i, 3, 45) - 0.5) * 8, y + 24 + hash(i, 4, 47) * 42);
        ctx.stroke();
      }
      ctx.restore();
    },
    true,
  );
}

function genDecalShadow(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
      g.addColorStop(0, 'rgba(0,0,0,0.8)');
      g.addColorStop(0.5, 'rgba(0,0,0,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 256, 256);
    },
    true,
  );
}

function genDecalGrime(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
      g.addColorStop(0, 'rgba(12,10,8,0.62)');
      g.addColorStop(0.55, 'rgba(14,12,10,0.34)');
      g.addColorStop(0.85, 'rgba(16,14,12,0.12)');
      g.addColorStop(1, 'rgba(16,14,12,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(128, 128, 122, 112, 0.4, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 18; i++) {
        const a = hash(i, 1, 61) * Math.PI * 2;
        const d = 40 + hash(i, 2, 63) * 70;
        const r = 6 + hash(i, 3, 65) * 16;
        const x = 128 + Math.cos(a) * d;
        const y = 128 + Math.sin(a) * d;
        const gg = ctx.createRadialGradient(x, y, 0, x, y, r);
        gg.addColorStop(0, 'rgba(12,10,8,0.4)');
        gg.addColorStop(1, 'rgba(12,10,8,0)');
        ctx.fillStyle = gg;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    },
    true,
  );
}

// v4.4 — empreinte mouillée de la silhouette (trace).
function genDecalWet(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      ctx.save();
      ctx.translate(128, 128);
      ctx.rotate(-0.1);
      const grad = ctx.createRadialGradient(0, 12, 6, 0, 12, 78);
      grad.addColorStop(0, 'rgba(188, 220, 236, 0.78)');
      grad.addColorStop(0.62, 'rgba(146, 188, 208, 0.5)');
      grad.addColorStop(1, 'rgba(146, 188, 208, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 14, 52, 86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(198, 226, 240, 0.72)';
      for (let i = 0; i < 5; i++) {
        const tx = -40 + i * 20;
        const ty = -64 + Math.abs(i - 2) * 4;
        ctx.beginPath();
        ctx.ellipse(tx, ty, 9 - Math.abs(i - 2) * 1.2, 12, -0.1 + i * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(168, 204, 224, 0.4)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 14, 40, 72, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 7; i++) {
        const dx = -84 + hash(i, 1, 91) * 168;
        const dy = -86 + hash(i, 2, 93) * 172;
        ctx.fillStyle = 'rgba(190, 222, 238, 0.4)';
        ctx.beginPath();
        ctx.ellipse(dx, dy, 3 + hash(i, 3, 95) * 5, 2 + hash(i, 4, 97) * 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
    true,
  );
}

// v4.4 — main dans la buée glacée (froid de cave et trace).
function genDecalFrost(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      ctx.fillStyle = 'rgba(196, 226, 242, 0.72)';
      ctx.save();
      ctx.translate(128, 150);
      ctx.rotate(-0.2);
      ctx.beginPath();
      ctx.ellipse(0, 8, 44, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      const fingers = [
        [-32, -24, -14, 76],
        [-13, -38, -4, 88],
        [8, -40, 8, 86],
        [27, -28, 22, 74],
        [-46, 8, -68, 58],
      ];
      for (const [x, y, ang, len] of fingers) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((ang * Math.PI) / 180);
        ctx.beginPath();
        ctx.ellipse(0, -len / 2, 11, len / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = 'rgba(170, 208, 228, 0.28)';
      for (let i = 0; i < 7; i++) {
        ctx.lineWidth = 4 + hash(i, 3, 79) * 9;
        ctx.beginPath();
        const x = 52 + hash(i, 4, 81) * 152;
        const y = 110 + hash(i, 5, 83) * 110;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (hash(i, 6, 85) - 0.5) * 18, y + 24 + hash(i, 7, 87) * 52);
        ctx.stroke();
      }
    },
    true,
  );
}

// v5.1 — flaque d’eau réfléchissante et coulure murale (pluie, fuites).
function genDecalPuddle(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      const g = ctx.createRadialGradient(128, 132, 10, 128, 132, 124);
      g.addColorStop(0, 'rgba(34, 52, 66, 0.78)');
      g.addColorStop(0.62, 'rgba(28, 42, 56, 0.6)');
      g.addColorStop(0.9, 'rgba(24, 36, 48, 0.22)');
      g.addColorStop(1, 'rgba(24, 36, 48, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(128, 132, 118, 86, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150, 194, 222, 0.3)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(108 + i * 22, 128 + i * 9, 24 + i * 12, 10 + i * 5, 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(196, 228, 246, 0.42)';
      ctx.beginPath();
      ctx.ellipse(86, 108, 34, 11, 0.35, 0, Math.PI * 2);
      ctx.fill();
    },
    true,
  );
}

function genDecalDrip(): RawLayer {
  return drawn(
    MAT_SIZE,
    (ctx) => {
      for (let i = 0; i < 9; i++) {
        const x = 34 + hash(i, 1, 111) * 188;
        const len = 70 + hash(i, 2, 113) * 150;
        const w = 5 + hash(i, 3, 117) * 14;
        const top = 8 + hash(i, 4, 119) * 40;
        const g = ctx.createLinearGradient(0, top, 0, top + len);
        g.addColorStop(0, 'rgba(38, 30, 22, 0.55)');
        g.addColorStop(0.4, 'rgba(46, 36, 26, 0.36)');
        g.addColorStop(1, 'rgba(54, 44, 34, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(x, top + len / 2, w, len / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(22, 18, 14, 0.5)';
        ctx.beginPath();
        ctx.ellipse(x, top + 2, w * 1.3, w * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    true,
  );
}

function genMarkerAmber(): RawLayer {
  return paint(
    MAT_SIZE,
    (u, v) => {
      const l = 0.86 + fbm(0, u, v, 4, 2) * 0.2;
      P.r = 236 * l;
      P.g = 178 * l;
      P.b = 102 * l;
      P.rg = 0.3;
    },
    false,
  );
}

function genCandleFlame(): RawLayer {
  return paint(
    MAT_SIZE,
    (u, v) => {
      const t = clamp(1 - v, 0, 1);
      const edge = 1 - Math.abs(u - 0.5) * 2;
      P.r = 255;
      P.g = 168 + t * 72 + edge * 12;
      P.b = 64 + t * 110 + edge * 24;
      P.rg = 0.4;
    },
    false,
  );
}

function genCoffee(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const ring = Math.max(0, 1 - Math.abs(Math.hypot(u - 0.5, v - 0.5) * 2 - 0.8) * 9);
    const crema = ring * (0.5 + 0.5 * fbm(0, u, v, 8, 2));
    P.r = 34 + crema * 78;
    P.g = 20 + crema * 52;
    P.b = 12 + crema * 26;
    P.h = 0.5;
    P.rg = 0.07;
  }, false);
}

function genPorcelain(): RawLayer {
  return paint(MAT_SIZE, (u, v) => {
    const big = fbm(0, u, v, 4, 3, 0.1, 0.2);
    const fine = fbm(1, u, v, 44, 2);
    const grime = Math.max(0, fbm(2, u, v, 5, 3, 0.3, 0.5) - 0.54) * 1.8;
    const streak = Math.max(0, fbm(3, u, v, 10, 2, 0.6, 0.1) - 0.56) * 1.8;
    const l = 196 + (big - 0.5) * 12 + (fine - 0.5) * 5 - grime * 38 - streak * 24;
    P.r = l;
    P.g = l * 1.015;
    P.b = l * 0.995;
    P.h = 0.5 + (fine - 0.5) * 0.1;
    P.rg = clamp(0.14 + grime * 0.3 + streak * 0.2, 0.08, 0.7);
  });
}

// ── material table ──────────────────────────────────────────────────────────

interface Spec {
  name: string;
  rough: number;
  metal?: number;
  emit?: number;
  flags?: number;
  normalStrength?: number;
  cavity?: number;
  make: (S: number) => RawLayer;
}

const SPECS: Spec[] = [
  // Floors
  { name: 'floor_carpet', rough: 0.94, normalStrength: 4, cavity: 1.2, make: genCarpet },
  { name: 'floor_tile', rough: 0.24, normalStrength: 4.5, cavity: 1.1, make: genFloorTile },
  { name: 'floor_concrete', rough: 0.56, normalStrength: 4, cavity: 1.1, make: genFloorConcrete },
  { name: 'floor_wood', rough: 0.36, normalStrength: 4, cavity: 1.2, make: genFloorWood },
  { name: 'floor_tile_white', rough: 0.18, normalStrength: 5, cavity: 1.4, make: genFloorTileWhite },
  // Walls
  { name: 'wall_plaster', rough: 0.86, normalStrength: 2.4, cavity: 0.9, make: genWallPlaster },
  { name: 'wall_institutional', rough: 0.78, normalStrength: 2.6, cavity: 1, make: () => genWallInstitutional(false) },
  { name: 'wall_concrete', rough: 0.82, normalStrength: 3.6, cavity: 1.1, make: genWallConcrete },
  { name: 'wall_old', rough: 0.88, normalStrength: 3, cavity: 1.1, make: () => genWallInstitutional(true) },
  { name: 'wall_tile', rough: 0.16, normalStrength: 5, cavity: 1.5, make: genWallTile },
  { name: 'wall_panel', rough: 0.44, normalStrength: 3.4, cavity: 1.2, make: genWallPanel },
  // Ceiling & lamps
  { name: 'ceiling_acoustic', rough: 0.94, normalStrength: 3.4, cavity: 1.2, make: genAcousticCeiling },
  { name: 'ceiling_concrete', rough: 0.86, normalStrength: 3.2, cavity: 1.1, make: genCeilingConcrete },
  { name: 'lamp_diffuser', rough: 0.34, normalStrength: 2.2, cavity: 0.6, make: genLampDiffuser },
  { name: 'lamp_tube', rough: 0.22, normalStrength: 2, cavity: 0.5, make: genLampTube },
  // Wood & metal
  { name: 'wood_dark', rough: 0.42, normalStrength: 3, cavity: 0.9, make: () => genWood(301, 86, 56, 34, 0.2, 14) },
  { name: 'wood_light', rough: 0.4, normalStrength: 3, cavity: 0.9, make: () => genWood(351, 170, 132, 86, 0.13, 16) },
  { name: 'door_paint', rough: 0.42, normalStrength: 2.6, cavity: 0.9, make: genDoorPaint },
  { name: 'metal_steel', rough: 0.28, metal: 0.95, normalStrength: 2.2, cavity: 0.6, make: genMetalSteel },
  { name: 'metal_dark', rough: 0.46, metal: 0.62, normalStrength: 2.6, cavity: 0.9, make: genMetalDark },
  { name: 'metal_galvanized', rough: 0.4, metal: 0.86, normalStrength: 2.8, cavity: 0.7, make: genGalvanized },
  { name: 'gold', rough: 0.28, metal: 1, normalStrength: 2, cavity: 0.6, make: genGold },
  { name: 'rubber', rough: 0.84, normalStrength: 3, cavity: 0.8, make: genRubber },
  // Fabric & cloth
  { name: 'fabric_blue', rough: 0.92, normalStrength: 3.6, cavity: 1, make: () => genFabric(801, 44, 62, 88, 0.8, true) },
  { name: 'fabric_dark', rough: 0.94, normalStrength: 3.6, cavity: 1, make: () => genFabric(851, 34, 36, 42, 0.7, false) },
  { name: 'fabric_sofa', rough: 0.93, normalStrength: 4, cavity: 1.1, make: () => genFabric(871, 112, 100, 76, 0.9, false) },
  { name: 'cloth_dark', rough: 0.9, normalStrength: 3.6, cavity: 1, make: () => genFabric(901, 42, 44, 52, 0.6, true) },
  { name: 'cloth_light', rough: 0.86, normalStrength: 3.2, cavity: 0.8, make: () => genFabric(931, 192, 188, 178, 0.45, false) },
  { name: 'fabric_denim', rough: 0.88, normalStrength: 4, cavity: 1, make: () => genFabric(951, 46, 64, 94, 0.75, true) },
  { name: 'fabric_navy', rough: 0.88, normalStrength: 3.6, cavity: 1, make: () => genFabric(971, 30, 42, 72, 0.65, true) },
  // Characters
  { name: 'skin', rough: 0.52, flags: MF_SKIN, normalStrength: 1.4, cavity: 0.4, make: () => genSkin(false) },
  { name: 'skin_pale', rough: 0.58, flags: MF_SKIN, normalStrength: 1.4, cavity: 0.5, make: () => genSkin(true) },
  { name: 'hair_dark', rough: 0.5, normalStrength: 4.4, cavity: 1.2, make: () => genHair(46, 36, 30) },
  { name: 'hair_grey', rough: 0.55, normalStrength: 4.4, cavity: 1.2, make: () => genHair(146, 142, 136) },
  { name: 'hair_brown', rough: 0.52, normalStrength: 4.4, cavity: 1.2, make: () => genHair(98, 62, 40) },
  { name: 'eye_sclera', rough: 0.12, normalStrength: 0.5, cavity: 0.2, make: genEyeSclera },
  { name: 'eye_iris', rough: 0.06, normalStrength: 1.2, cavity: 0.2, make: genEyeIris },
  { name: 'lip', rough: 0.42, normalStrength: 2, cavity: 0.5, make: genLip },
  { name: 'leather', rough: 0.36, normalStrength: 3, cavity: 0.9, make: genLeather },
  // Screens, signs & papers
  { name: 'screen_green', rough: 0.16, emit: 1.35, make: genScreenGreen },
  { name: 'screen_static', rough: 0.18, emit: 1.05, make: genScreenStatic },
  { name: 'vending_front', rough: 0.12, emit: 0.95, make: genVendingFront },
  { name: 'paper', rough: 0.9, normalStrength: 1.6, cavity: 0.5, make: () => genPaper() },
  { name: 'whiteboard', rough: 0.18, make: genWhiteboard },
  { name: 'clock_face', rough: 0.18, emit: 0.26, make: genClockFace },
  { name: 'exit_sign', rough: 0.3, emit: 2.2, make: genExitSign },
  { name: 'photo', rough: 0.36, emit: 0.05, make: genPhoto },
  { name: 'panel_grey', rough: 0.44, normalStrength: 1.6, cavity: 0.6, make: genPanelGrey },
  { name: 'sign_sheet', rough: 0.38, make: genSignSheet },
  { name: 'poster_911', rough: 0.64, normalStrength: 1.2, cavity: 0.6, make: genPoster911 },
  { name: 'poster_notice', rough: 0.64, normalStrength: 1.2, cavity: 0.6, make: genPosterNotice },
  { name: 'screen_central', rough: 0.14, emit: 1.05, make: genScreenCentral },
  // Props
  { name: 'leaf', rough: 0.5, flags: MF_FOLIAGE, normalStrength: 3.2, cavity: 0.8, make: genLeaf },
  { name: 'pot', rough: 0.84, normalStrength: 3, cavity: 0.9, make: genPot },
  { name: 'cardboard', rough: 0.9, normalStrength: 3, cavity: 0.8, make: genCardboard },
  { name: 'plastic_white', rough: 0.3, normalStrength: 2.2, cavity: 0.7, make: genPlasticWhite },
  { name: 'glass_window', rough: 0.07, emit: 0.3, normalStrength: 3, cavity: 0.4, make: genGlassWindow },
  { name: 'mirror', rough: 0.05, metal: 0.96, normalStrength: 1.2, cavity: 0.4, make: genMirror },
  { name: 'porcelain', rough: 0.14, normalStrength: 1.6, cavity: 0.6, make: genPorcelain },
  { name: 'coffee', rough: 0.07, normalStrength: 1, cavity: 0.2, make: genCoffee },
  // Decals & emissive markers
  { name: 'decal_blood', rough: 0.2, make: genDecalBlood },
  { name: 'decal_hand', rough: 0.3, make: genDecalHand },
  { name: 'decal_scrawl', rough: 0.5, make: genDecalScrawl },
  { name: 'decal_shadow', rough: 1, make: genDecalShadow },
  { name: 'decal_grime', rough: 0.55, make: genDecalGrime },
  { name: 'decal_wet', rough: 0.12, make: genDecalWet },
  { name: 'decal_frost', rough: 0.25, make: genDecalFrost },
  { name: 'decal_puddle', rough: 0.05, metal: 0.15, make: genDecalPuddle },
  { name: 'decal_drip', rough: 0.35, make: genDecalDrip },
  { name: 'marker_amber', rough: 0.3, emit: 1.2, make: genMarkerAmber },
  { name: 'candle_flame', rough: 0.4, emit: 2.4, make: genCandleFlame },
];

export const MATERIAL_COUNT = SPECS.length;

export interface MaterialInfo {
  id: number;
  name: string;
  layer: number;
  rough: number;
  emit: number;
  metal: number;
  flags: number;
}

const INFOS: MaterialInfo[] = SPECS.map((s, i) => ({
  id: i,
  name: s.name,
  layer: i,
  rough: s.rough,
  emit: s.emit ?? 0,
  metal: s.metal ?? 0,
  flags: s.flags ?? 0,
}));
const BY_NAME = new Map<string, MaterialInfo>(INFOS.map((m) => [m.name, m]));

export function mat(name: string): MaterialInfo {
  const m = BY_NAME.get(name);
  if (!m) throw new Error(`Matériau 3D inconnu : ${name}`);
  return m;
}

export function materialLayerCount(): number {
  return SPECS.length;
}

// ── finalisation: normal map, cavity and ORM ────────────────────────────────

function finalizeLayer(S: number, raw: RawLayer, spec: Spec): { normal: Uint8ClampedArray; orm: Uint8ClampedArray } {
  const OS = S >> 1;
  const nrm = new Uint8ClampedArray(S * S * 4);
  const orm = new Uint8ClampedArray(OS * OS * 4);
  const h = raw.height;
  const strength = (spec.normalStrength ?? 0) * (S / 256);
  const ao = h ? new Float32Array(S * S) : null;

  if (h && strength > 0) {
    for (let y = 0; y < S; y++) {
      const yc = y * S;
      const ym = ((y - 1 + S) % S) * S;
      const yp = ((y + 1) % S) * S;
      for (let x = 0; x < S; x++) {
        const xm = x === 0 ? S - 1 : x - 1;
        const xp = x === S - 1 ? 0 : x + 1;
        const dx = (h[yc + xp] - h[yc + xm]) * strength;
        const dy = (h[yp + x] - h[ym + x]) * strength;
        const nx = -dx;
        const ny = -dy;
        const il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        const i4 = (yc + x) * 4;
        nrm[i4] = (nx * il * 0.5 + 0.5) * 255;
        nrm[i4 + 1] = (ny * il * 0.5 + 0.5) * 255;
        nrm[i4 + 2] = (il * 0.5 + 0.5) * 255;
        nrm[i4 + 3] = 255;
      }
    }
  } else {
    for (let i = 0; i < S * S; i++) {
      const j = i * 4;
      nrm[j] = 128;
      nrm[j + 1] = 128;
      nrm[j + 2] = 255;
      nrm[j + 3] = 255;
    }
  }

  // Cavity AO: compare height to a blurred copy.
  if (h && ao) {
    const r = Math.max(2, Math.round(S / 80));
    const tmp = new Float32Array(S * S);
    const inv = 1 / (r * 2 + 1);
    for (let y = 0; y < S; y++) {
      const row = y * S;
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += h[row + ((k + S) % S)];
      for (let x = 0; x < S; x++) {
        tmp[row + x] = acc * inv;
        acc += h[row + ((x + r + 1 + S) % S)] - h[row + ((x - r + S) % S)];
      }
    }
    const cav = (spec.cavity ?? 1) * 3.4;
    for (let y = 0; y < S; y++) {
      const ym = ((y - 1 + S) % S) * S;
      const yp = ((y + 1) % S) * S;
      const row = y * S;
      for (let x = 0; x < S; x++) {
        const xm = x === 0 ? S - 1 : x - 1;
        const xp = x === S - 1 ? 0 : x + 1;
        const blur = (tmp[ym + xm] + tmp[ym + x] + tmp[ym + xp] + tmp[row + xm] + tmp[row + x] + tmp[row + xp] + tmp[yp + xm] + tmp[yp + x] + tmp[yp + xp]) / 9;
        ao[row + x] = clamp(1 + (h[row + x] - blur) * cav, 0.42, 1);
      }
    }
  }

  for (let y = 0; y < OS; y++) {
    for (let x = 0; x < OS; x++) {
      let rr = 0;
      let mm = 0;
      let aa = 0;
      let hh = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const i = (y * 2 + dy) * S + (x * 2 + dx);
          const rv = raw.rough ? raw.rough[i] : -1;
          const mv = raw.metal ? raw.metal[i] : -1;
          rr += rv < 0 ? spec.rough : rv;
          mm += mv < 0 ? spec.metal ?? 0 : mv;
          aa += ao ? ao[i] : 1;
          hh += h ? h[i] : 0.5;
        }
      }
      const j = (y * OS + x) * 4;
      orm[j] = (aa / 4) * 255;
      orm[j + 1] = clamp(rr / 4, 0.02, 1) * 255;
      orm[j + 2] = clamp(mm / 4, 0, 1) * 255;
      orm[j + 3] = clamp(hh / 4, 0, 1) * 255;
    }
  }
  return { normal: nrm, orm };
}

export interface BuiltLayer {
  layer: number;
  name: string;
  albedo: Uint8ClampedArray;
  normal: Uint8ClampedArray;
  orm: Uint8ClampedArray;
}

/**
 * Build every material layer and hand it to `onLayer`. Nothing is retained in
 * memory: upload straight to GPU texture arrays.
 */
export function generateMaterials(S: number, onLayer: (built: BuiltLayer) => void): void {
  if (!noiseTables.length) initNoise();
  SPECS.forEach((spec, i) => {
    const raw = spec.make(S);
    const fin = finalizeLayer(S, raw, spec);
    onLayer({ layer: i, name: spec.name, albedo: raw.albedo, normal: fin.normal, orm: fin.orm });
  });
}

// ── shared detail / lens textures ───────────────────────────────────────────

/** Tileable micro-detail noise (R fine grain, G medium blotch, B ridged, A coarse). */
export function generateDetailTexture(S = 256): Uint8ClampedArray {
  if (!noiseTables.length) initNoise();
  const out = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S;
      const v = (y + 0.5) / S;
      const r = fbm(0, u, v, 32, 3) * 0.7 + hash(x, y, 3) * 0.3;
      const g = fbm(1, u, v, 8, 3, 0.2, 0.4);
      const b = ridged(2, u, v, 12, 2, 0.1, 0.3);
      const a = fbm(3, u, v, 4, 3, 0.4, 0.1);
      const j = (y * S + x) * 4;
      out[j] = r * 255;
      out[j + 1] = g * 255;
      out[j + 2] = b * 255;
      out[j + 3] = a * 255;
    }
  }
  return out;
}

/** Soft lens dirt / smudge map used to modulate bloom. */
export function generateLensDirt(S = 256): Uint8ClampedArray {
  if (!noiseTables.length) initNoise();
  const out = new Uint8ClampedArray(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x + 0.5) / S;
      const v = (y + 0.5) / S;
      let n = fbm(0, u, v, 3, 3, 0.2, 0.5);
      let b = Math.max(0, n - 0.52) * 1.5;
      // A few soft bokeh-ish specks.
      for (let i = 0; i < 14; i++) {
        const cx = hash(i, 1, 911);
        const cy = hash(i, 2, 913);
        const cr = 0.02 + hash(i, 3, 915) * 0.05;
        const d = Math.hypot(u - cx, v - cy);
        if (d < cr) b += (1 - d / cr) ** 2 * 0.5;
      }
      const edge = Math.min(u, 1 - u, v, 1 - v);
      b *= 0.4 + smooth(0, 0.2, edge) * 0.6;
      const j = (y * S + x) * 4;
      out[j] = 255 * clamp(b * 0.9 + 0.08, 0, 1);
      out[j + 1] = 255 * clamp(b * 0.85 + 0.07, 0, 1);
      out[j + 2] = 255 * clamp(b * 0.75 + 0.06, 0, 1);
      out[j + 3] = 255;
    }
  }
  return out;
}

/** Sub-rectangle (local UV 0..1) for one row of the door sign sheet. */
export function signRowUV(label: string): [number, number, number, number] {
  const labels = signLabels();
  let i = labels.indexOf(label);
  if (i < 0) i = 0;
  return [0, i / 16, 1, (i + 1) / 16];
}
