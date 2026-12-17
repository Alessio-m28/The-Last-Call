/**
 * Procedural human figures: smooth lofted bodies, sculpted heads and layered
 * clothing, hair and faces. Built entirely from the shared MeshBuilder
 * primitives (no external model or texture sheet).
 */
import { MeshBuilder, type DrawOpts, type Vec3 } from './geo3d';

export interface CharStyle {
  height: number;
  top: string;
  bottom: string;
  hair: string;
  skin: string;
  shoes: string;
  bulk: number;
  hairStyle: 'short' | 'long' | 'bun';
  blanket?: boolean;
  emit?: number;
  tie?: string;
  collar?: 'open' | 'closed' | 'jacket';
  belt?: string;
  veil?: boolean;
}

export const CHAR_STYLES: Record<string, CharStyle> = {
  leo: {
    height: 1.76, top: 'fabric_denim', bottom: 'fabric_dark', hair: 'hair_dark', skin: 'skin',
    shoes: 'leather', bulk: 1.0, hairStyle: 'short', collar: 'jacket', belt: 'leather',
  },
  ines: {
    height: 1.66, top: 'cloth_light', bottom: 'fabric_dark', hair: 'hair_brown', skin: 'skin',
    shoes: 'leather', bulk: 0.87, hairStyle: 'long', collar: 'open', belt: 'leather',
  },
  sonia: {
    height: 1.7, top: 'fabric_navy', bottom: 'fabric_dark', hair: 'hair_dark', skin: 'skin',
    shoes: 'leather', bulk: 0.93, hairStyle: 'bun', collar: 'open', belt: 'leather',
  },
  kessler: {
    height: 1.79, top: 'cloth_light', bottom: 'fabric_dark', hair: 'hair_grey', skin: 'skin_pale',
    shoes: 'leather', bulk: 1.07, hairStyle: 'short', collar: 'closed', tie: 'fabric_dark', belt: 'leather',
  },
  ilya: {
    height: 1.74, top: 'fabric_sofa', bottom: 'fabric_sofa', hair: 'hair_brown', skin: 'skin_pale',
    shoes: 'fabric_dark', bulk: 0.86, hairStyle: 'long', blanket: true,
  },
  entity: {
    height: 2.02, top: 'cloth_light', bottom: 'cloth_light', hair: 'hair_dark', skin: 'skin_pale',
    shoes: 'cloth_light', bulk: 0.6, hairStyle: 'long', emit: 0.12, veil: true,
  },
};

type EllOpts = DrawOpts & { seg?: number; rings?: number; profile?: (t: number) => number };

export function buildCharacter(b: MeshBuilder, x: number, z: number, yaw: number, style: CharStyle, phase: number): void {
  const k = style.height / 1.76;
  const bu = style.bulk;
  const animUpper: [number, number] = [1, phase];
  const animLower: [number, number] = [0.35, phase];
  const em = style.emit ?? 0;
  const upper: DrawOpts = { anim: animUpper, emit: em };
  const lower: DrawOpts = { anim: animLower, emit: em };
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const loc = (lx: number, ly: number, lz: number): Vec3 => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const ell = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, matName: string, opts: EllOpts = {}): void => {
    const [wx, wy, wz] = loc(lx, ly, lz);
    b.ellipsoid(wx, wy, wz, rx, ry, rz, matName, { seg: 12, rings: 8, ...opts, yaw });
  };
  const lim = (a: [number, number, number], d: [number, number, number], r0: number, r1: number, matName: string, opts: DrawOpts & { segments?: number; roundCaps?: boolean } = {}): void => {
    b.limb(loc(a[0], a[1], a[2]), loc(d[0], d[1], d[2]), r0, r1, matName, { segments: 10, ...opts });
  };

  // ── Shoes and legs ────────────────────────────────────────────────────────
  if (!style.blanket) {
    for (const side of [-1, 1]) {
      const hipX = side * 0.094 * bu;
      const kneeX = side * 0.099 * bu;
      const ankleX = side * 0.1 * bu;
      // Shoe: heel/upper + toe box + rubber sole.
      ell(side * 0.1 * bu, 0.06, 0.035, 0.056 * bu, 0.052, 0.115, style.shoes, { ...lower, ao: 0.78, seg: 12, rings: 6 });
      ell(side * 0.1 * bu, 0.047, 0.105, 0.055 * bu, 0.04, 0.07, style.shoes, { ...lower, ao: 0.84, seg: 12, rings: 6 });
      ell(side * 0.1 * bu, 0.018, 0.05, 0.06 * bu, 0.016, 0.14, 'rubber', { ...lower, ao: 0.55, seg: 12, rings: 5 });
      // Trousers: thigh + shin.
      lim([hipX, 0.86 * k, 0], [kneeX, 0.47 * k, 0.014], 0.088 * bu, 0.066 * bu, style.bottom, { ...lower, ao: 0.86, roundCaps: true });
      lim([kneeX, 0.47 * k, 0.014], [ankleX, 0.08, 0.0], 0.064 * bu, 0.047 * bu, style.bottom, { ...lower, ao: 0.82, roundCaps: true });
    }
  }

  // ── Hips / pelvis ─────────────────────────────────────────────────────────
  if (!style.blanket) {
    b.loft(x, z, yaw, [
      { y: 0.8 * k, rx: 0.16 * bu, rz: 0.1 * bu, square: 2.5 },
      { y: 0.87 * k, rx: 0.18 * bu, rz: 0.118 * bu, square: 2.6 },
      { y: 0.95 * k, rx: 0.176 * bu, rz: 0.116 * bu, square: 2.6 },
      { y: 1.01 * k, rx: 0.158 * bu, rz: 0.104 * bu, square: 2.5 },
    ], style.bottom, { ...lower, ao: 0.86, seg: 20, capBottom: true });
  }

  // ── Torso / blanket ───────────────────────────────────────────────────────
  if (style.blanket) {
    b.loft(x, z, yaw, [
      { y: 0.05, rx: 0.2 * bu, rz: 0.15 * bu, square: 2.2 },
      { y: 0.36 * k, rx: 0.208 * bu, rz: 0.156 * bu, square: 2.3 },
      { y: 0.8 * k, rx: 0.216 * bu, rz: 0.162 * bu, square: 2.4 },
      { y: 1.1 * k, rx: 0.202 * bu, rz: 0.148 * bu, square: 2.5 },
      { y: 1.32 * k, rx: 0.196 * bu, rz: 0.136 * bu, square: 2.6 },
      { y: 1.43 * k, rx: 0.162 * bu, rz: 0.116 * bu, square: 2.4 },
      { y: 1.5 * k, rx: 0.086 * bu, rz: 0.076 * bu, square: 2.2 },
    ], style.top, { ...upper, ao: 0.88, seg: 22, capBottom: true });
    // Folded blanket trim around the shoulders and a front fold seam.
    b.band(x, 1.4 * k, z, yaw, 0.174 * bu, 0.126 * bu, 0.03, 0.075, 'cloth_dark', { ...upper, ao: 0.92, seg: 22 });
    ell(0.05, 0.95 * k, 0.152 * bu, 0.018, 0.34 * k, 0.018, 'cloth_dark', { ...upper, ao: 0.8, seg: 8, rings: 6 });
    ell(-0.07, 0.55 * k, 0.152 * bu, 0.016, 0.26 * k, 0.016, 'cloth_dark', { ...upper, ao: 0.78, seg: 8, rings: 6 });
  } else {
    b.loft(x, z, yaw, [
      { y: 0.98 * k, rx: 0.15 * bu, rz: 0.1 * bu, square: 2.4 },
      { y: 1.06 * k, rx: 0.156 * bu, rz: 0.105 * bu, square: 2.5 },
      { y: 1.2 * k, rx: 0.176 * bu, rz: 0.116 * bu, square: 2.6 },
      { y: 1.33 * k, rx: 0.192 * bu, rz: 0.122 * bu, square: 2.7 },
      { y: 1.42 * k, rx: 0.2 * bu, rz: 0.112 * bu, square: 2.8 },
      { y: 1.462 * k, rx: 0.128 * bu, rz: 0.086 * bu, square: 2.3 },
      { y: 1.49 * k, rx: 0.076 * bu, rz: 0.066 * bu, square: 2.2 },
      { y: 1.512 * k, rx: 0.058 * bu, rz: 0.054 * bu, square: 2.2 },
    ], style.top, { ...upper, ao: 0.93, seg: 22 });
    // Shoulder yoke smooths the collar-bone transition.
    ell(0, 1.448 * k, 0.004, 0.122 * bu, 0.046, 0.08 * bu, style.top, { ...upper, ao: 0.94, seg: 14, rings: 8 });
    const chestZ = (yy: number): number => {
      const t = Math.min(1, Math.max(0, (yy / k - 0.98) / 0.36));
      return (0.1 + 0.024 * Math.sin(t * Math.PI * 0.82)) * bu;
    };
    // Belt and buckle.
    if (style.belt) {
      b.band(x, 1.0 * k, z, yaw, 0.162 * bu, 0.109 * bu, 0.014, 0.042, style.belt, { ...lower, ao: 0.9, seg: 22 });
      ell(0, 1.0 * k, 0.112 * bu, 0.022, 0.02, 0.009, 'metal_steel', { ...lower, ao: 0.95, seg: 8, rings: 5 });
    }
    // Buttons / zipper.
    if (style.collar === 'jacket') {
      // Zipper tape following the chest curve.
      for (let i = 0; i < 7; i++) {
        const yy = (1.03 + i * 0.062) * k;
        ell(0, yy, chestZ(yy) + 0.003, 0.007, 0.03 * k, 0.008, 'metal_dark', { ...upper, ao: 0.9, seg: 6, rings: 4 });
      }
      // Chest pocket flaps.
      for (const side of [-1, 1]) {
        const yy = 1.275 * k;
        ell(side * 0.088 * bu, yy, chestZ(yy) * 0.93, 0.04 * bu, 0.016, 0.012, style.top, { ...upper, ao: 0.88, seg: 8, rings: 5 });
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const yy = (1.07 + i * 0.085) * k;
        ell(0, yy, chestZ(yy) + 0.003, 0.0105, 0.0105, 0.007, 'plastic_white', { ...upper, ao: 0.95, seg: 8, rings: 5 });
      }
    }
    // Collar.
    if (style.collar === 'closed') {
      b.band(x, 1.488 * k, z, yaw, 0.088 * bu, 0.07 * bu, 0.03, 0.05, style.top, { ...upper, ao: 0.97, seg: 20 });
      if (style.tie) {
        // Tie knot + blade.
        ell(0, 1.455 * k, 0.083 * bu, 0.026, 0.024, 0.018, style.tie, { ...upper, ao: 0.94, seg: 8, rings: 5 });
        b.loft(x, z, yaw, [
          { y: 1.12 * k, rx: 0.04, rz: 0.011, oz: chestZ(1.12 * k) + 0.006, square: 2.6 },
          { y: 1.28 * k, rx: 0.03, rz: 0.011, oz: chestZ(1.28 * k) + 0.006, square: 2.6 },
          { y: 1.435 * k, rx: 0.021, rz: 0.011, oz: chestZ(1.435 * k) + 0.006, square: 2.6 },
        ], style.tie, { ...upper, ao: 0.95, seg: 12 });
      }
    } else {
      // Open collar: a low band around the neck base + exposed throat.
      b.band(x, 1.482 * k, z, yaw, 0.09 * bu, 0.072 * bu, 0.03, 0.048, style.top, { ...upper, ao: 0.97, seg: 20 });
      if (style.tie) {
        ell(0, 1.445 * k, 0.074 * bu, 0.022, 0.02, 0.016, style.tie, { ...upper, ao: 0.94, seg: 8, rings: 5 });
      }
    }
  }

  // ── Arms and hands ────────────────────────────────────────────────────────
  if (!style.blanket) {
    const swing = Math.sin(phase) * 0.006;
    for (const side of [-1, 1]) {
      const sh: [number, number, number] = [side * 0.186 * bu, 1.392 * k, 0.0];
      const el: [number, number, number] = [side * 0.228 * bu, 1.15 * k, 0.022 + swing];
      const wr: [number, number, number] = [side * 0.22 * bu, 0.905 * k, 0.078 + swing];
      ell(sh[0], sh[1], sh[2], 0.064 * bu, 0.06, 0.073 * bu, style.top, { ...upper, seg: 12, rings: 7, ao: 0.95 });
      lim(sh, el, 0.058 * bu, 0.049 * bu, style.top, { ...upper, ao: 0.95, roundCaps: true });
      lim(el, wr, 0.049 * bu, 0.039 * bu, style.top, { ...upper, ao: 0.95, roundCaps: true });
      // Cuff ring at the wrist.
      lim([wr[0] * 0.995, wr[1] + 0.035, wr[2] - 0.01], [wr[0] * 0.99, wr[1] - 0.005, wr[2] + 0.004], 0.044 * bu, 0.042 * bu, style.top, { ...upper, ao: 0.97, segments: 10 });
      // Hand: palm, thumb, finger mass.
      const hx = wr[0] * 0.985;
      const hy = 0.848 * k;
      const hz = 0.098;
      ell(hx, hy, hz, 0.043 * bu, 0.062, 0.031, style.skin, { ...upper, seg: 10, rings: 7, ao: 0.94 });
      ell(hx - side * 0.03 * bu, hy + 0.03 * k, hz - 0.008, 0.017, 0.032, 0.021, style.skin, { ...upper, seg: 8, rings: 5, ao: 0.92 });
      ell(hx + side * 0.004 * bu, hy - 0.045 * k, hz + 0.004, 0.038 * bu, 0.032, 0.027, style.skin, { ...upper, seg: 8, rings: 5, ao: 0.9 });
    }
  }

  // ── Neck, head and face ───────────────────────────────────────────────────
  lim([0, 1.46 * k, -0.004], [0, 1.565 * k, 0.008], 0.052 * bu, 0.046 * bu, style.skin, { ...upper, ao: 0.86 });
  const hy = 1.648 * k;
  // Cranium, jaw and chin.
  ell(0, hy, 0.012, 0.085, 0.114, 0.097, style.skin, { ...upper, seg: 16, rings: 10, ao: 0.97 });
  ell(0, hy - 0.062 * k, 0.032, 0.062, 0.056 * k, 0.062, style.skin, { ...upper, seg: 14, rings: 8, ao: 0.94 });
  ell(0, hy - 0.096 * k, 0.062, 0.03, 0.025 * k, 0.028, style.skin, { ...upper, seg: 10, rings: 6, ao: 0.92 });
  // Ears.
  for (const side of [-1, 1]) {
    ell(side * 0.086, hy - 0.006 * k, 0.004, 0.012, 0.03 * k, 0.02, style.skin, { ...upper, seg: 8, rings: 6, ao: 0.86 });
  }
  // Eyes: sclera, iris and pupil, with a lash line above.
  for (const side of [-1, 1]) {
    const ex = side * 0.033;
    const ey = hy + 0.008 * k;
    ell(ex, ey, 0.093, 0.0165, 0.0095, 0.011, 'eye_sclera', { ...upper, seg: 10, rings: 6, ao: 0.88 });
    ell(ex, ey, 0.1015, 0.0078, 0.0078, 0.0045, 'eye_iris', { ...upper, seg: 9, rings: 6, ao: 1 });
    ell(ex, ey, 0.1048, 0.0036, 0.0036, 0.0025, 'hair_dark', { ...upper, seg: 7, rings: 4, ao: 0.8 });
    ell(ex, ey + 0.0105 * k, 0.101, 0.0185, 0.0032, 0.0055, style.hair, { ...upper, seg: 8, rings: 4, ao: 0.75 });
    // Eyebrow.
    ell(ex + side * 0.002, hy + 0.035 * k, 0.096, 0.022, 0.0045, 0.007, style.hair, { ...upper, seg: 8, rings: 5, ao: 0.86 });
  }
  // Nose and lips.
  ell(0, hy - 0.014 * k, 0.103, 0.0135, 0.028 * k, 0.019, style.skin, { ...upper, seg: 10, rings: 7, ao: 0.96 });
  ell(0, hy - 0.036 * k, 0.099, 0.016, 0.012 * k, 0.015, style.skin, { ...upper, seg: 9, rings: 5, ao: 0.93 });
  ell(0, hy - 0.057 * k, 0.089, 0.022, 0.0062, 0.011, 'lip', { ...upper, seg: 10, rings: 5, ao: 0.88 });
  ell(0, hy - 0.064 * k, 0.087, 0.018, 0.0055, 0.01, 'lip', { ...upper, seg: 10, rings: 5, ao: 0.84 });

  // ── Hair ──────────────────────────────────────────────────────────────────
  const hair = style.hair;
  if (style.hairStyle === 'short') {
    ell(0, hy + 0.038 * k, -0.012, 0.093, 0.086, 0.103, hair, { ...upper, seg: 16, rings: 9, ao: 0.92 });
    ell(0, hy - 0.022 * k, -0.045, 0.089, 0.084, 0.068, hair, { ...upper, seg: 14, rings: 8, ao: 0.88 });
    // Side-swept fringe.
    ell(0.024, hy + 0.085 * k, 0.056, 0.07, 0.03, 0.048, hair, { ...upper, seg: 12, rings: 6, ao: 0.94 });
    ell(-0.045, hy + 0.07 * k, 0.04, 0.035, 0.036, 0.05, hair, { ...upper, seg: 10, rings: 6, ao: 0.9 });
    for (const side of [-1, 1]) {
      ell(side * 0.081, hy - 0.024 * k, 0.016, 0.012, 0.036 * k, 0.024, hair, { ...upper, seg: 8, rings: 5, ao: 0.85 });
    }
  } else if (style.hairStyle === 'bun') {
    ell(0, hy + 0.036 * k, -0.012, 0.094, 0.088, 0.104, hair, { ...upper, seg: 16, rings: 9, ao: 0.92 });
    ell(0, hy - 0.02 * k, -0.042, 0.09, 0.086, 0.07, hair, { ...upper, seg: 14, rings: 8, ao: 0.88 });
    // Bun at the back of the head + side sweep + fringe.
    ell(0, hy + 0.005 * k, -0.112, 0.054, 0.056, 0.05, hair, { ...upper, seg: 12, rings: 8, ao: 0.9 });
    ell(0.028, hy + 0.084 * k, 0.054, 0.066, 0.032, 0.048, hair, { ...upper, seg: 12, rings: 6, ao: 0.94 });
    for (const side of [-1, 1]) {
      ell(side * 0.082, hy - 0.02 * k, 0.014, 0.014, 0.042 * k, 0.028, hair, { ...upper, seg: 8, rings: 5, ao: 0.86 });
    }
  } else {
    // Long hair: crown, back curtain, side locks and a parted fringe.
    ell(0, hy + 0.038 * k, -0.01, 0.095, 0.088, 0.106, hair, { ...upper, seg: 16, rings: 9, ao: 0.92 });
    ell(0, hy - 0.1 * k, -0.052, 0.098, 0.165 * k, 0.062, hair, { ...upper, seg: 16, rings: 9, ao: 0.88 });
    for (const side of [-1, 1]) {
      ell(side * 0.084, hy - 0.075 * k, 0.004, 0.027, 0.14 * k, 0.056, hair, { ...upper, seg: 12, rings: 8, ao: 0.9 });
      ell(side * 0.06, hy + 0.078 * k, 0.05, 0.04, 0.03, 0.048, hair, { ...upper, seg: 12, rings: 6, ao: 0.94 });
    }
    ell(0.01, hy + 0.092 * k, 0.028, 0.046, 0.026, 0.058, hair, { ...upper, seg: 12, rings: 6, ao: 0.93 });
    if (style.veil) {
      // Strands hanging over the face.
      ell(-0.042, hy - 0.045 * k, 0.068, 0.031, 0.115 * k, 0.03, hair, { ...upper, seg: 10, rings: 7, ao: 0.86 });
      ell(0.046, hy - 0.03 * k, 0.066, 0.027, 0.1 * k, 0.028, hair, { ...upper, seg: 10, rings: 7, ao: 0.84 });
      ell(0.0, hy + 0.02 * k, 0.076, 0.06, 0.03, 0.03, hair, { ...upper, seg: 10, rings: 6, ao: 0.9 });
    }
  }
  // Small details for the wrapped figure: a collar fold under the chin.
  if (style.blanket) {
    b.loft(x, z, yaw, [
      { y: 1.44 * k, rx: 0.12 * bu, rz: 0.098 * bu, square: 2.3 },
      { y: 1.5 * k, rx: 0.092 * bu, rz: 0.08 * bu, square: 2.2 },
    ], 'cloth_dark', { ...upper, ao: 0.94, seg: 18 });
  }
}
