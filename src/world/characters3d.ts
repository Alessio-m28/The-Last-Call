/**
 * Procedural human figures with a small rigid-bone rig.
 *
 * Each character mesh is built in model space (origin at the feet, facing +Z)
 * and stores one bone index per vertex in the last vertex attribute. Every
 * frame `poseCharacter` runs forward kinematics for the 24-bone skeleton and
 * writes world-space skinning matrices for the vertex shader: breathing,
 * weight shifts, head tracking, blinks, speech, hand gestures, the seated
 * figure tracing on the floor and the twitching pale silhouette.
 */
import { MeshBuilder, type DrawOpts, type LoftRing, type MeshData, type Vec3 } from './geo3d';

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
  /** Arm length multiplier (the pale figure has unnaturally long arms). */
  armLen?: number;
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
    shoes: 'cloth_light', bulk: 0.6, hairStyle: 'long', emit: 0.12, veil: true, armLen: 1.22,
  },
};

export type CharPose = 'stand' | 'seated';

export const CHAR_BONES = 24;

export const BONE = {
  ROOT: 0,
  SPINE: 1,
  HEAD: 2,
  JAW: 3,
  HAIR_L: 4,
  HAIR_R: 5,
  HAIR_BACK: 6,
  ARM_L: 7,
  FOREARM_L: 8,
  HAND_L: 9,
  FINGERS_L: 10,
  ARM_R: 11,
  FOREARM_R: 12,
  HAND_R: 13,
  FINGERS_R: 14,
  THIGH_L: 15,
  SHIN_L: 16,
  FOOT_L: 17,
  THIGH_R: 18,
  SHIN_R: 19,
  FOOT_R: 20,
  EYELID_L: 21,
  EYELID_R: 22,
  EXTRA: 23,
} as const;

const PARENT: number[] = [
  -1, 0, 1, 2, 2, 2, 2,
  1, 7, 8, 9,
  1, 11, 12, 13,
  0, 15, 16,
  0, 18, 19,
  2, 2, 1,
];

type EllOpts = DrawOpts & { seg?: number; rings?: number };

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function smooth(x: number): number {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

function armPoints(style: CharStyle, side: number): { sh: Vec3; el: Vec3; wr: Vec3; hd: Vec3 } {
  const k = style.height / 1.76;
  const bu = style.bulk;
  const L = style.armLen ?? 1;
  const sh: Vec3 = [side * 0.186 * bu, 1.392 * k, 0.0];
  const el: Vec3 = [side * 0.228 * bu, (1.392 - 0.242 * L) * k, 0.022 * L];
  const wr: Vec3 = [side * 0.22 * bu, (1.392 - 0.487 * L) * k, 0.078 * L];
  const hd: Vec3 = [wr[0] * 0.985, wr[1] - 0.057 * k, wr[2] + 0.02 * L];
  return { sh, el, wr, hd };
}

/** Bind-pose joint pivots in model space (24 bones × xyz). */
export function makePivots(style: CharStyle, pose: CharPose): Float32Array {
  const p = new Float32Array(CHAR_BONES * 3);
  const k = style.height / 1.76;
  const bu = style.bulk;
  const set = (b: number, x: number, y: number, z: number): void => {
    p[b * 3] = x;
    p[b * 3 + 1] = y;
    p[b * 3 + 2] = z;
  };
  if (pose === 'seated') {
    const hy = 1.085 * k;
    const hz = 0.045;
    set(BONE.ROOT, 0, 0.05, 0);
    set(BONE.EXTRA, 0, 0.22 * k, 0.02);
    set(BONE.SPINE, 0, 0.22 * k, 0.02);
    set(BONE.HEAD, 0, 0.955 * k, 0.0);
    set(BONE.JAW, 0, hy - 0.004 * k, 0.02 + hz);
    set(BONE.HAIR_L, -0.075, hy + 0.03 * k, hz - 0.005);
    set(BONE.HAIR_R, 0.075, hy + 0.03 * k, hz - 0.005);
    set(BONE.HAIR_BACK, 0, hy + 0.02 * k, hz - 0.055);
    for (const side of [-1, 1]) {
      const isL = side < 0;
      set(isL ? BONE.ARM_L : BONE.ARM_R, side * 0.2 * bu, 0.74 * k, 0.02);
      set(isL ? BONE.FOREARM_L : BONE.FOREARM_R, side * 0.215 * bu, 0.5 * k, 0.16);
      set(isL ? BONE.HAND_L : BONE.HAND_R, side * 0.17 * bu, 0.085, 0.34);
      set(isL ? BONE.FINGERS_L : BONE.FINGERS_R, side * 0.17 * bu, 0.035, 0.405);
      set(isL ? BONE.THIGH_L : BONE.THIGH_R, 0, 0.05, 0);
      set(isL ? BONE.SHIN_L : BONE.SHIN_R, 0, 0.05, 0);
      set(isL ? BONE.FOOT_L : BONE.FOOT_R, 0, 0.05, 0);
      set(isL ? BONE.EYELID_L : BONE.EYELID_R, side * 0.033, hy + 0.03 * k, 0.088 + hz);
    }
    return p;
  }
  const hy = 1.648 * k;
  set(BONE.ROOT, 0, 0.95 * k, 0);
  set(BONE.SPINE, 0, 1.02 * k, 0);
  set(BONE.EXTRA, 0, 1.02 * k, 0);
  set(BONE.HEAD, 0, 1.5 * k, 0);
  set(BONE.JAW, 0, hy - 0.004 * k, 0.02);
  set(BONE.HAIR_L, -0.075, hy + 0.03 * k, -0.005);
  set(BONE.HAIR_R, 0.075, hy + 0.03 * k, -0.005);
  set(BONE.HAIR_BACK, 0, hy + 0.02 * k, -0.055);
  for (const side of [-1, 1]) {
    const isL = side < 0;
    const a = armPoints(style, side);
    set(isL ? BONE.ARM_L : BONE.ARM_R, a.sh[0], a.sh[1], a.sh[2]);
    set(isL ? BONE.FOREARM_L : BONE.FOREARM_R, a.el[0], a.el[1], a.el[2]);
    set(isL ? BONE.HAND_L : BONE.HAND_R, a.wr[0], a.wr[1], a.wr[2]);
    set(isL ? BONE.FINGERS_L : BONE.FINGERS_R, a.hd[0] + side * 0.002 * bu, a.hd[1] - 0.02 * k, a.hd[2] + 0.004);
    set(isL ? BONE.THIGH_L : BONE.THIGH_R, side * 0.094 * bu, 0.86 * k, 0);
    set(isL ? BONE.SHIN_L : BONE.SHIN_R, side * 0.099 * bu, 0.47 * k, 0.014);
    set(isL ? BONE.FOOT_L : BONE.FOOT_R, side * 0.1 * bu, 0.08, 0.0);
    set(isL ? BONE.EYELID_L : BONE.EYELID_R, side * 0.033, hy + 0.03 * k, 0.088);
  }
  return p;
}

export function buildCharacterMesh(style: CharStyle, pose: CharPose = 'stand'): MeshData {
  const b = new MeshBuilder();
  const k = style.height / 1.76;
  const bu = style.bulk;
  const em = style.emit ?? 0;
  let cur = 0;

  const use = (bone: number): void => {
    cur = bone;
  };
  const ell = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, matName: string, opts: EllOpts = {}): void => {
    b.ellipsoid(lx, ly, lz, rx, ry, rz, matName, { seg: 12, rings: 8, ao: 0.92, ...opts, emit: opts.emit ?? em, bone: cur });
  };
  const lim = (
    a: Vec3,
    d: Vec3,
    r0: number,
    r1: number,
    matName: string,
    opts: DrawOpts & { segments?: number; roundCaps?: boolean; caps?: boolean } = {},
  ): void => {
    b.limb(a, d, r0, r1, matName, { segments: 10, ao: 0.92, ...opts, emit: opts.emit ?? em, bone: cur });
  };
  const loft = (rings: LoftRing[], matName: string, opts: DrawOpts & { seg?: number; capTop?: boolean; capBottom?: boolean } = {}): void => {
    b.loft(0, 0, 0, rings, matName, { ...opts, ao: opts.ao ?? 0.9, emit: opts.emit ?? em, bone: cur });
  };
  const band = (y: number, rx: number, rz: number, thick: number, height: number, matName: string, opts: DrawOpts & { seg?: number } = {}): void => {
    b.band(0, y, 0, 0, rx, rz, thick, height, matName, { ...opts, ao: opts.ao ?? 0.93, emit: opts.emit ?? em, bone: cur });
  };

  const buildHead = (hy: number, hz: number, neckFrom: Vec3, neckTo: Vec3, longHair: number): void => {
    use(BONE.HEAD);
    lim(neckFrom, neckTo, 0.052 * bu, 0.046 * bu, style.skin, { ao: 0.86 });
    // Cranium, jaw base, ears.
    ell(0, hy, 0.012 + hz, 0.085, 0.114, 0.097, style.skin, { ao: 0.97, seg: 16, rings: 10 });
    ell(0, hy - 0.062 * k, 0.032 + hz, 0.062, 0.056 * k, 0.062, style.skin, { ao: 0.94, seg: 14, rings: 8 });
    for (const side of [-1, 1]) {
      ell(side * 0.086, hy - 0.006 * k, 0.004 + hz, 0.012, 0.03 * k, 0.02, style.skin, { ao: 0.86, seg: 8, rings: 6 });
    }
    // Eyes: sclera, iris, pupil, lash line and eyebrow.
    for (const side of [-1, 1]) {
      const ex = side * 0.033;
      const ey = hy + 0.008 * k;
      ell(ex, ey, 0.093 + hz, 0.0165, 0.0095, 0.011, 'eye_sclera', { seg: 10, rings: 6, ao: 0.88 });
      ell(ex, ey, 0.1015 + hz, 0.0078, 0.0078, 0.0045, 'eye_iris', { seg: 9, rings: 6, ao: 1 });
      ell(ex, ey, 0.1048 + hz, 0.0036, 0.0036, 0.0025, 'hair_dark', { seg: 7, rings: 4, ao: 0.8, emit: 0 });
      ell(ex, ey + 0.0105 * k, 0.101 + hz, 0.0185, 0.0032, 0.0055, style.hair, { seg: 8, rings: 4, ao: 0.75 });
      ell(ex + side * 0.002, hy + 0.035 * k, 0.096 + hz, 0.022, 0.0045, 0.007, style.hair, { seg: 8, rings: 5, ao: 0.86 });
    }
    // Nose, upper lip, mouth cavity, and lower jaw (chin + lower lip).
    ell(0, hy - 0.014 * k, 0.103 + hz, 0.0135, 0.028 * k, 0.019, style.skin, { seg: 10, rings: 7, ao: 0.96 });
    ell(0, hy - 0.036 * k, 0.099 + hz, 0.016, 0.012 * k, 0.015, style.skin, { seg: 9, rings: 5, ao: 0.93 });
    ell(0, hy - 0.057 * k, 0.089 + hz, 0.022, 0.0062, 0.011, 'lip', { seg: 10, rings: 5, ao: 0.88 });
    ell(0, hy - 0.058 * k, 0.080 + hz, 0.0165, 0.0075, 0.006, 'hair_dark', { seg: 10, rings: 5, ao: 0.4, emit: 0 });
    use(BONE.JAW);
    ell(0, hy - 0.08 * k, 0.046 + hz, 0.045, 0.03 * k, 0.042, style.skin, { seg: 12, rings: 7, ao: 0.9 });
    ell(0, hy - 0.096 * k, 0.062 + hz, 0.03, 0.025 * k, 0.028, style.skin, { seg: 10, rings: 6, ao: 0.92 });
    ell(0, hy - 0.064 * k, 0.087 + hz, 0.018, 0.0055, 0.01, 'lip', { seg: 10, rings: 5, ao: 0.84 });
    // Eyelids (one bone each): hidden inside the brow at rest, they slide down
    // and forward over the eye to blink.
    for (const side of [-1, 1]) {
      use(side < 0 ? BONE.EYELID_L : BONE.EYELID_R);
      ell(side * 0.033, hy + 0.03 * k, 0.088 + hz, 0.0185, 0.009 * k, 0.0105, style.skin, { seg: 10, rings: 6, ao: 0.95 });
    }

    // Hair.
    const hair = style.hair;
    if (style.hairStyle === 'short') {
      use(BONE.HEAD);
      ell(0, hy + 0.038 * k, -0.012 + hz, 0.093, 0.086, 0.103, hair, { seg: 16, rings: 9, ao: 0.92 });
      ell(0, hy - 0.022 * k, -0.045 + hz, 0.089, 0.084, 0.068, hair, { seg: 14, rings: 8, ao: 0.88 });
      ell(0.024, hy + 0.085 * k, 0.056 + hz, 0.07, 0.03, 0.048, hair, { seg: 12, rings: 6, ao: 0.94 });
      ell(-0.045, hy + 0.07 * k, 0.04 + hz, 0.035, 0.036, 0.05, hair, { seg: 10, rings: 6, ao: 0.9 });
      for (const side of [-1, 1]) {
        ell(side * 0.081, hy - 0.024 * k, 0.016 + hz, 0.012, 0.036 * k, 0.024, hair, { seg: 8, rings: 5, ao: 0.85 });
      }
    } else if (style.hairStyle === 'bun') {
      use(BONE.HEAD);
      ell(0, hy + 0.036 * k, -0.012 + hz, 0.094, 0.088, 0.104, hair, { seg: 16, rings: 9, ao: 0.92 });
      ell(0, hy - 0.02 * k, -0.042 + hz, 0.09, 0.086, 0.07, hair, { seg: 14, rings: 8, ao: 0.88 });
      ell(0, hy + 0.005 * k, -0.112 + hz, 0.054, 0.056, 0.05, hair, { seg: 12, rings: 8, ao: 0.9 });
      ell(0.028, hy + 0.084 * k, 0.054 + hz, 0.066, 0.032, 0.048, hair, { seg: 12, rings: 6, ao: 0.94 });
      for (const side of [-1, 1]) {
        ell(side * 0.082, hy - 0.02 * k, 0.014 + hz, 0.014, 0.042 * k, 0.028, hair, { seg: 8, rings: 5, ao: 0.86 });
      }
    } else {
      // Long hair: crown and fringe on the head, curtain and side locks on their own bones.
      use(BONE.HEAD);
      ell(0, hy + 0.038 * k, -0.01 + hz, 0.095, 0.088, 0.106, hair, { seg: 16, rings: 9, ao: 0.92 });
      for (const side of [-1, 1]) {
        ell(side * 0.06, hy + 0.078 * k, 0.05 + hz, 0.04, 0.03, 0.048, hair, { seg: 12, rings: 6, ao: 0.94 });
      }
      ell(0.01, hy + 0.092 * k, 0.028 + hz, 0.046, 0.026, 0.058, hair, { seg: 12, rings: 6, ao: 0.93 });
      use(BONE.HAIR_BACK);
      ell(0, hy - 0.1 * k * longHair, -0.052 + hz, 0.098, 0.165 * k * longHair, 0.062, hair, { seg: 16, rings: 9, ao: 0.88 });
      if (longHair > 1.05) {
        ell(0, hy - (0.1 + 0.15) * k * longHair, -0.05 + hz, 0.086, 0.1 * k * longHair, 0.05, hair, { seg: 12, rings: 7, ao: 0.86 });
      }
      for (const side of [-1, 1]) {
        use(side < 0 ? BONE.HAIR_L : BONE.HAIR_R);
        ell(side * 0.084, hy - 0.075 * k * longHair, 0.004 + hz, 0.027, 0.14 * k * longHair, 0.056, hair, { seg: 12, rings: 8, ao: 0.9 });
        ell(side * 0.05, hy + 0.07 * k, 0.052 + hz, 0.036, 0.03, 0.046, hair, { seg: 12, rings: 6, ao: 0.93 });
      }
      if (style.veil) {
        // Strands hanging over the face.
        use(BONE.HAIR_L);
        ell(-0.042, hy - 0.045 * k, 0.068 + hz, 0.031, 0.115 * k, 0.03, hair, { seg: 10, rings: 7, ao: 0.86 });
        use(BONE.HAIR_R);
        ell(0.046, hy - 0.03 * k, 0.066 + hz, 0.027, 0.1 * k, 0.028, hair, { seg: 10, rings: 7, ao: 0.84 });
        use(BONE.HEAD);
        ell(0.0, hy + 0.02 * k, 0.076 + hz, 0.06, 0.03, 0.03, hair, { seg: 10, rings: 6, ao: 0.9 });
      }
    }
  };

  if (pose === 'seated') {
    // Draped blanket pooling on the floor (root) under the seated body (spine).
    use(BONE.ROOT);
    loft(
      [
        { y: 0.012 * k, rx: 0.335 * bu, rz: 0.30 * bu, oz: 0.10, square: 2.2 },
        { y: 0.075 * k, rx: 0.33 * bu, rz: 0.29 * bu, oz: 0.10, square: 2.2 },
        { y: 0.15 * k, rx: 0.305 * bu, rz: 0.27 * bu, oz: 0.09, square: 2.25 },
        { y: 0.2 * k, rx: 0.285 * bu, rz: 0.25 * bu, oz: 0.085, square: 2.3 },
      ],
      style.top,
      { ao: 0.86, seg: 24, capBottom: true },
    );
    use(BONE.SPINE);
    loft(
      [
        { y: 0.09 * k, rx: 0.278 * bu, rz: 0.242 * bu, oz: 0.085, square: 2.3 },
        { y: 0.26 * k, rx: 0.272 * bu, rz: 0.25 * bu, oz: 0.10, square: 2.3 },
        { y: 0.4 * k, rx: 0.258 * bu, rz: 0.23 * bu, oz: 0.085, square: 2.35 },
        { y: 0.54 * k, rx: 0.238 * bu, rz: 0.185 * bu, oz: 0.035, square: 2.4 },
        { y: 0.68 * k, rx: 0.222 * bu, rz: 0.155 * bu, oz: 0.0, square: 2.45 },
        { y: 0.8 * k, rx: 0.205 * bu, rz: 0.128 * bu, oz: -0.02, square: 2.5 },
        { y: 0.885 * k, rx: 0.165 * bu, rz: 0.10 * bu, oz: -0.03, square: 2.4 },
        { y: 0.935 * k, rx: 0.088 * bu, rz: 0.076 * bu, oz: -0.025, square: 2.2 },
      ],
      style.top,
      { ao: 0.9, seg: 24, capTop: true },
    );
    // Blanket trim over the shoulders, folds over the knees and seams.
    loft(
      [
        { y: 0.8 * k, rx: 0.21 * bu, rz: 0.133 * bu, oz: -0.02, square: 2.5 },
        { y: 0.845 * k, rx: 0.2 * bu, rz: 0.126 * bu, oz: -0.025, square: 2.48 },
        { y: 0.885 * k, rx: 0.17 * bu, rz: 0.105 * bu, oz: -0.03, square: 2.4 },
      ],
      'cloth_dark',
      { ao: 0.92, seg: 24 },
    );
    ell(0.0, 0.33 * k, 0.335 * bu, 0.205 * bu, 0.022, 0.028, 'cloth_dark', { ao: 0.84, seg: 12, rings: 5 });
    ell(0.03 * bu, 0.225 * k, 0.348 * bu, 0.225 * bu, 0.019, 0.026, 'cloth_dark', { ao: 0.82, seg: 12, rings: 5 });
    ell(0.075 * bu, 0.52 * k, 0.15 * bu, 0.016, 0.23 * k, 0.016, 'cloth_dark', { ao: 0.82, seg: 8, rings: 6 });
    ell(-0.075 * bu, 0.32 * k, 0.305 * bu, 0.014, 0.19 * k, 0.014, 'cloth_dark', { ao: 0.8, seg: 8, rings: 6 });
    ell(-0.12 * bu, 0.7 * k, 0.1 * bu, 0.013, 0.14 * k, 0.014, 'cloth_dark', { ao: 0.8, seg: 8, rings: 6 });
    // Folded collar under the chin.
    loft(
      [
        { y: 0.915 * k, rx: 0.125 * bu, rz: 0.1 * bu, oz: -0.02, square: 2.3 },
        { y: 0.975 * k, rx: 0.094 * bu, rz: 0.082 * bu, oz: -0.015, square: 2.2 },
      ],
      'cloth_dark',
      { ao: 0.94, seg: 20 },
    );
    // Forearms emerging from under the blanket, hands flat on the concrete.
    for (const side of [-1, 1]) {
      const isL = side < 0;
      const elbow: Vec3 = [side * 0.205 * bu, 0.36 * k, 0.2];
      const wrist: Vec3 = [side * 0.17 * bu, 0.075, 0.335];
      use(isL ? BONE.FOREARM_L : BONE.FOREARM_R);
      lim(elbow, wrist, 0.052 * bu, 0.038 * bu, style.skin, { ao: 0.88, roundCaps: true });
      // Blanket cuff around the arm where it leaves the cocoon.
      lim([side * 0.212 * bu, 0.31 * k, 0.195], [side * 0.195 * bu, 0.19 * k, 0.27], 0.072 * bu, 0.06 * bu, style.top, { ao: 0.86, segments: 12 });
      lim([side * 0.2 * bu, 0.23 * k, 0.245], [side * 0.19 * bu, 0.195 * k, 0.265], 0.064 * bu, 0.06 * bu, 'cloth_dark', { ao: 0.88, segments: 12 });
      const hd: Vec3 = [side * 0.17 * bu, 0.042, 0.365];
      use(isL ? BONE.HAND_L : BONE.HAND_R);
      ell(hd[0], hd[1], hd[2], 0.044 * bu, 0.026, 0.056, style.skin, { seg: 12, rings: 7, ao: 0.86 });
      ell(hd[0], hd[1] + 0.008, hd[2] - 0.02, 0.04 * bu, 0.024, 0.034, style.skin, { seg: 10, rings: 6, ao: 0.9 });
      // Thumb on the inner side.
      ell(hd[0] - side * 0.043 * bu, 0.03, 0.378, 0.015, 0.014, 0.028, style.skin, { seg: 8, rings: 5, ao: 0.84 });
      use(isL ? BONE.FINGERS_L : BONE.FINGERS_R);
      const fx = [-0.03, -0.01, 0.01, 0.03];
      const fz = [0.428, 0.436, 0.436, 0.426];
      for (let f = 0; f < 4; f++) {
        ell(hd[0] + fx[f] * bu, 0.026, fz[f], 0.012 * bu, 0.013, 0.036, style.skin, { seg: 8, rings: 5, ao: 0.82 });
      }
    }
    buildHead(1.085 * k, 0.045, [0, 0.93 * k, 0.0], [0, 1.085 * k - 0.083 * k, 0.045 + 0.008], 1.12);
    return b.finalize();
  }

  // ── Standing body ─────────────────────────────────────────────────────────
  if (!style.blanket) {
    for (const side of [-1, 1]) {
      const isL = side < 0;
      // Shoes: heel/upper + toe box + rubber sole.
      use(isL ? BONE.FOOT_L : BONE.FOOT_R);
      ell(side * 0.1 * bu, 0.06, 0.035, 0.056 * bu, 0.052, 0.115, style.shoes, { ao: 0.78, seg: 12, rings: 6 });
      ell(side * 0.1 * bu, 0.047, 0.105, 0.055 * bu, 0.04, 0.07, style.shoes, { ao: 0.84, seg: 12, rings: 6 });
      ell(side * 0.1 * bu, 0.018, 0.05, 0.06 * bu, 0.016, 0.14, 'rubber', { ao: 0.55, seg: 12, rings: 5 });
      // Trousers: thigh + shin.
      use(isL ? BONE.THIGH_L : BONE.THIGH_R);
      lim([side * 0.094 * bu, 0.86 * k, 0], [side * 0.099 * bu, 0.47 * k, 0.014], 0.088 * bu, 0.066 * bu, style.bottom, { ao: 0.86, roundCaps: true });
      use(isL ? BONE.SHIN_L : BONE.SHIN_R);
      lim([side * 0.099 * bu, 0.47 * k, 0.014], [side * 0.1 * bu, 0.08, 0.0], 0.064 * bu, 0.047 * bu, style.bottom, { ao: 0.82, roundCaps: true });
    }
    use(BONE.ROOT);
    loft(
      [
        { y: 0.8 * k, rx: 0.16 * bu, rz: 0.1 * bu, square: 2.5 },
        { y: 0.87 * k, rx: 0.18 * bu, rz: 0.118 * bu, square: 2.6 },
        { y: 0.95 * k, rx: 0.176 * bu, rz: 0.116 * bu, square: 2.6 },
        { y: 1.01 * k, rx: 0.158 * bu, rz: 0.104 * bu, square: 2.5 },
      ],
      style.bottom,
      { ao: 0.86, seg: 20, capBottom: true },
    );
  }

  use(BONE.SPINE);
  if (style.blanket) {
    loft(
      [
        { y: 0.05, rx: 0.2 * bu, rz: 0.15 * bu, square: 2.2 },
        { y: 0.36 * k, rx: 0.208 * bu, rz: 0.156 * bu, square: 2.3 },
        { y: 0.8 * k, rx: 0.216 * bu, rz: 0.162 * bu, square: 2.4 },
        { y: 1.1 * k, rx: 0.202 * bu, rz: 0.148 * bu, square: 2.5 },
        { y: 1.32 * k, rx: 0.196 * bu, rz: 0.136 * bu, square: 2.6 },
        { y: 1.43 * k, rx: 0.162 * bu, rz: 0.116 * bu, square: 2.4 },
        { y: 1.5 * k, rx: 0.086 * bu, rz: 0.076 * bu, square: 2.2 },
      ],
      style.top,
      { ao: 0.88, seg: 22, capBottom: true },
    );
    band(1.4 * k, 0.174 * bu, 0.126 * bu, 0.03, 0.075, 'cloth_dark', { ao: 0.92, seg: 22 });
    ell(0.05, 0.95 * k, 0.152 * bu, 0.018, 0.34 * k, 0.018, 'cloth_dark', { ao: 0.8, seg: 8, rings: 6 });
    ell(-0.07, 0.55 * k, 0.152 * bu, 0.016, 0.26 * k, 0.016, 'cloth_dark', { ao: 0.78, seg: 8, rings: 6 });
  } else {
    loft(
      [
        { y: 0.98 * k, rx: 0.15 * bu, rz: 0.1 * bu, square: 2.4 },
        { y: 1.06 * k, rx: 0.156 * bu, rz: 0.105 * bu, square: 2.5 },
        { y: 1.2 * k, rx: 0.176 * bu, rz: 0.116 * bu, square: 2.6 },
        { y: 1.33 * k, rx: 0.192 * bu, rz: 0.122 * bu, square: 2.7 },
        { y: 1.42 * k, rx: 0.2 * bu, rz: 0.112 * bu, square: 2.8 },
        { y: 1.462 * k, rx: 0.128 * bu, rz: 0.086 * bu, square: 2.3 },
        { y: 1.49 * k, rx: 0.076 * bu, rz: 0.066 * bu, square: 2.2 },
        { y: 1.512 * k, rx: 0.058 * bu, rz: 0.054 * bu, square: 2.2 },
      ],
      style.top,
      { ao: 0.93, seg: 22 },
    );
    // Shoulder yoke smooths the collar-bone transition.
    ell(0, 1.448 * k, 0.004, 0.122 * bu, 0.046, 0.08 * bu, style.top, { ao: 0.94, seg: 14, rings: 8 });
    const chestZ = (yy: number): number => {
      const t = Math.min(1, Math.max(0, (yy / k - 0.98) / 0.36));
      return (0.1 + 0.024 * Math.sin(t * Math.PI * 0.82)) * bu;
    };
    if (style.belt) {
      band(1.0 * k, 0.162 * bu, 0.109 * bu, 0.014, 0.042, style.belt, { ao: 0.9, seg: 22 });
      ell(0, 1.0 * k, 0.112 * bu, 0.022, 0.02, 0.009, 'metal_steel', { ao: 0.95, seg: 8, rings: 5 });
    }
    if (style.collar === 'jacket') {
      for (let i = 0; i < 7; i++) {
        const yy = (1.03 + i * 0.062) * k;
        ell(0, yy, chestZ(yy) + 0.003, 0.007, 0.03 * k, 0.008, 'metal_dark', { ao: 0.9, seg: 6, rings: 4 });
      }
      for (const side of [-1, 1]) {
        const yy = 1.275 * k;
        ell(side * 0.088 * bu, yy, chestZ(yy) * 0.93, 0.04 * bu, 0.016, 0.012, style.top, { ao: 0.88, seg: 8, rings: 5 });
      }
    } else {
      for (let i = 0; i < 4; i++) {
        const yy = (1.07 + i * 0.085) * k;
        ell(0, yy, chestZ(yy) + 0.003, 0.0105, 0.0105, 0.007, 'plastic_white', { ao: 0.95, seg: 8, rings: 5 });
      }
    }
    if (style.collar === 'closed') {
      band(1.488 * k, 0.088 * bu, 0.07 * bu, 0.03, 0.05, style.top, { ao: 0.97, seg: 20 });
      if (style.tie) {
        ell(0, 1.455 * k, 0.083 * bu, 0.026, 0.024, 0.018, style.tie, { ao: 0.94, seg: 8, rings: 5 });
        loft(
          [
            { y: 1.12 * k, rx: 0.04, rz: 0.011, oz: chestZ(1.12 * k) + 0.006, square: 2.6 },
            { y: 1.28 * k, rx: 0.03, rz: 0.011, oz: chestZ(1.28 * k) + 0.006, square: 2.6 },
            { y: 1.435 * k, rx: 0.021, rz: 0.011, oz: chestZ(1.435 * k) + 0.006, square: 2.6 },
          ],
          style.tie,
          { ao: 0.95, seg: 12 },
        );
      }
    } else {
      band(1.482 * k, 0.09 * bu, 0.072 * bu, 0.03, 0.048, style.top, { ao: 0.97, seg: 20 });
      if (style.tie) {
        ell(0, 1.445 * k, 0.074 * bu, 0.022, 0.02, 0.016, style.tie, { ao: 0.94, seg: 8, rings: 5 });
      }
    }
  }

  // Arms and hands.
  if (!style.blanket) {
    for (const side of [-1, 1]) {
      const isL = side < 0;
      const a = armPoints(style, side);
      const sh = a.sh;
      const el = a.el;
      const wr = a.wr;
      const hd = a.hd;
      use(isL ? BONE.ARM_L : BONE.ARM_R);
      ell(sh[0], sh[1], sh[2], 0.064 * bu, 0.06, 0.073 * bu, style.top, { seg: 12, rings: 7, ao: 0.95 });
      lim(sh, el, 0.058 * bu, 0.049 * bu, style.top, { ao: 0.95, roundCaps: true });
      use(isL ? BONE.FOREARM_L : BONE.FOREARM_R);
      lim(el, wr, 0.049 * bu, 0.039 * bu, style.top, { ao: 0.95, roundCaps: true });
      // Cuff ring at the wrist.
      lim([wr[0] * 0.995, wr[1] + 0.035, wr[2] - 0.01], [wr[0] * 0.99, wr[1] - 0.005, wr[2] + 0.004], 0.044 * bu, 0.042 * bu, style.top, { ao: 0.97, segments: 10 });
      use(isL ? BONE.HAND_L : BONE.HAND_R);
      ell(hd[0], hd[1], hd[2], 0.043 * bu, 0.062, 0.031, style.skin, { seg: 10, rings: 7, ao: 0.94 });
      ell(hd[0] - side * 0.03 * bu, hd[1] + 0.03 * k, hd[2] - 0.008, 0.017, 0.032, 0.021, style.skin, { seg: 8, rings: 5, ao: 0.92 });
      use(isL ? BONE.FINGERS_L : BONE.FINGERS_R);
      ell(hd[0] + side * 0.004 * bu, hd[1] - 0.045 * k, hd[2] + 0.004, 0.038 * bu, 0.032, 0.027, style.skin, { seg: 8, rings: 5, ao: 0.9 });
    }
  }

  buildHead(1.648 * k, 0, [0, 1.46 * k, -0.004], [0, 1.565 * k, 0.008], 1);

  // ── v5.1 — vêtements et détails : poches, badge, revers, boucles, coutures ──
  if (!style.blanket) {
    use(BONE.SPINE);
    const torsoZ = (yy: number): number => {
      const tt = clamp((yy / k - 0.98) / 0.36, 0, 1);
      return (0.1 + 0.024 * Math.sin(tt * Math.PI * 0.82)) * bu;
    };
    if (style.veil) {
      // Silhouette v5.1 : lés déchirés, voile effiloché et ongles interminables.
      const strips: [number, number, number][] = [
        [-0.185, 0.82, 0.62], [-0.1, 0.74, 0.46], [-0.03, 0.66, 0.36], [0.05, 0.72, 0.44],
        [0.13, 0.78, 0.54], [0.2, 0.86, 0.34], [-0.22, 0.9, 0.3], [0.0, 0.8, 0.22],
      ];
      for (const [sx, sy, sz] of strips) {
        const top: Vec3 = [sx * bu, sy * k, (sx < 0 ? 0.065 : sx > 0.1 ? -0.055 : 0.02) * bu];
        const bot: Vec3 = [sx * bu * 1.06 + 0.015 * Math.sin(sx * 19), (sy - 0.48) * k, top[2] + sz * 0.11];
        lim(top, bot, 0.032 * bu, 0.006, style.top, { ao: 0.88, segments: 8 });
        lim([top[0], top[1] - 0.04, top[2]], [bot[0], bot[1] + 0.07, bot[2]], 0.011, 0.002, 'cloth_dark', { ao: 0.7, segments: 6, emit: 0 });
      }
      // Lambeaux sur les bras.
      for (const side of [-1, 1]) {
        const isL = side < 0;
        const a = armPoints(style, side);
        use(isL ? BONE.FOREARM_L : BONE.FOREARM_R);
        const m: Vec3 = [(a.el[0] + a.wr[0]) / 2, (a.el[1] + a.wr[1]) / 2, (a.el[2] + a.wr[2]) / 2];
        lim([m[0] + side * 0.025, m[1], m[2]], [m[0] + side * 0.05, m[1] - 0.3 * k, m[2] + 0.03], 0.026 * bu, 0.004, style.top, { ao: 0.86, segments: 8 });
        lim([m[0] - side * 0.01, m[1] - 0.02, m[2] + 0.01], [m[0] - side * 0.005, m[1] - 0.24 * k, m[2] + 0.055], 0.017 * bu, 0.003, 'cloth_dark', { ao: 0.72, segments: 7, emit: 0 });
        // Griffes : quatre doigts fins et démesurés, articulés sur la main.
        const hd = a.hd;
        use(isL ? BONE.FINGERS_L : BONE.FINGERS_R);
        for (let f = 0; f < 4; f++) {
          const off = (f - 1.5) * 0.017 * bu;
          lim(
            [hd[0] + off, hd[1] - 0.022 * k, hd[2] + 0.012],
            [hd[0] + off * 1.5, hd[1] - (0.17 + f * 0.014) * k, hd[2] + 0.075 + f * 0.01],
            0.0105 * bu,
            0.002,
            style.skin,
            { ao: 0.96, segments: 7 },
          );
        }
        lim([hd[0] - side * 0.032 * bu, hd[1] - 0.01, hd[2] + 0.01], [hd[0] - side * 0.07 * bu, hd[1] - 0.13 * k, hd[2] + 0.05], 0.011 * bu, 0.002, style.skin, { ao: 0.95, segments: 7 });
      }
      // Orbites creusées et larmes noires pour un visage lisible dans le noir.
      use(BONE.HEAD);
      for (const side of [-1, 1]) {
        ell(side * 0.033, 1.648 * k + 0.008 * k, 0.106, 0.0205, 0.0155, 0.006, 'cloth_dark', { seg: 12, rings: 6, ao: 0.25, emit: 0 });
        ell(side * 0.033, 1.648 * k - 0.028 * k, 0.103, 0.0065, 0.046 * k, 0.006, 'cloth_dark', { seg: 8, rings: 5, ao: 0.3, emit: 0 });
        ell(side * 0.033, 1.648 * k + 0.008 * k, 0.11, 0.0068, 0.0068, 0.003, 'eye_sclera', { seg: 9, rings: 5, ao: 1, emit: 0.7 });
      }
      ell(0, 1.648 * k - 0.098 * k, 0.075, 0.032, 0.026, 0.02, 'cloth_dark', { seg: 10, rings: 6, ao: 0.3, emit: 0 });
      band(0.98 * k, 0.164 * bu, 0.112 * bu, 0.02, 0.03, 'cloth_dark', { ao: 0.86, emit: 0 });
    } else {
      // Poche poitrine + badge nominatif retenu par un cordon.
      const px = -0.088 * bu;
      const py = 1.285 * k;
      const pz = torsoZ(py) + 0.004;
      ell(px, py, pz, 0.036 * bu, 0.008, 0.007, style.collar === 'jacket' ? 'fabric_dark' : 'cloth_dark', { seg: 10, rings: 5, ao: 0.86 });
      ell(px, py + 0.016, pz + 0.006, 0.021, 0.03, 0.006, 'plastic_white', { seg: 10, rings: 6, ao: 0.95 });
      ell(px, py + 0.02, pz + 0.011, 0.011, 0.012, 0.002, 'metal_steel', { seg: 8, rings: 4, ao: 0.95 });
      lim([-0.062 * bu, 1.47 * k, torsoZ(1.47 * k) + 0.012], [px, py + 0.04, pz + 0.006], 0.0065, 0.005, 'fabric_dark', { ao: 0.86, segments: 7 });
      lim([0.062 * bu, 1.47 * k, torsoZ(1.47 * k) + 0.012], [px, py + 0.04, pz + 0.006], 0.0065, 0.005, 'fabric_dark', { ao: 0.86, segments: 7 });
      // Revers et poches basses.
      if (style.collar === 'jacket' || style.collar === 'closed') {
        for (const side of [-1, 1]) {
          const lapTop: Vec3 = [side * 0.058 * bu, 1.46 * k, torsoZ(1.46 * k) + 0.008];
          const lapBot: Vec3 = [side * 0.102 * bu, 1.29 * k, torsoZ(1.29 * k) + 0.009];
          lim(lapTop, lapBot, 0.018 * bu, 0.014 * bu, style.top, { ao: 0.95, segments: 8 });
          lim([lapBot[0], lapBot[1] - 0.02, lapBot[2] - 0.004], [lapBot[0] + side * 0.012, lapBot[1] - 0.17 * k, lapBot[2] - 0.012], 0.011, 0.009, 'cloth_dark', { ao: 0.84, segments: 7 });
        }
        const hy = 1.075 * k;
        for (const side of [-1, 1]) {
          ell(side * 0.105 * bu, hy, torsoZ(hy) - 0.004, 0.052 * bu, 0.015, 0.011, style.top, { seg: 10, rings: 5, ao: 0.9 });
        }
      }
      // Passants de ceinture et ourlet de veste / gilet.
      if (style.belt) {
        for (const lx of [-0.115, -0.06, 0.06, 0.115]) {
          ell(lx * bu, 1.0 * k, torsoZ(1.0 * k) + 0.006, 0.011, 0.032, 0.012, style.bottom, { seg: 8, rings: 5, ao: 0.86 });
        }
      }
      band(0.985 * k, 0.168 * bu, 0.111 * bu, 0.014, 0.038, style.top, { ao: 0.9 });
      // Petit gilet / cardigan pour Inès et Sonia : bordure et boutons.
      if (style.collar === 'open') {
        for (let i = 0; i < 3; i++) {
          const yy = (1.1 + i * 0.095) * k;
          ell(0.022 * bu, yy, torsoZ(yy) + 0.008, 0.009, 0.009, 0.006, i % 2 === 0 ? 'metal_steel' : 'plastic_white', { seg: 8, rings: 4, ao: 0.95 });
        }
        lim([-0.03 * bu, 1.44 * k, torsoZ(1.44 * k) + 0.01], [-0.005 * bu, 1.08 * k, torsoZ(1.08 * k) + 0.008], 0.011, 0.009, 'cloth_dark', { ao: 0.9, segments: 7 });
      }
      // Kessler : lunettes à monture sombre et montre au poignet.
      if (style.collar === 'closed' && style.hairStyle === 'short') {
        use(BONE.HEAD);
        const ey = 1.648 * k + 0.008 * k;
        for (const side of [-1, 1]) {
          ell(side * 0.033, ey, 0.108, 0.023, 0.017, 0.003, 'metal_dark', { seg: 12, rings: 5, ao: 0.9 });
          ell(side * 0.033, ey, 0.1105, 0.017, 0.011, 0.002, 'glass_window', { seg: 12, rings: 5, ao: 1, emit: 0.16 });
          lim([side * 0.056, ey + 0.003, 0.106], [side * 0.083, ey + 0.006, 0.086], 0.0035, 0.003, 'metal_dark', { ao: 0.9, segments: 6 });
        }
        lim([-0.011, ey, 0.109], [0.011, ey, 0.109], 0.0035, 0.0035, 'metal_dark', { ao: 0.9, segments: 6 });
        const wa = armPoints(style, -1);
        use(BONE.FOREARM_L);
        ell(wa.wr[0], wa.wr[1] + 0.055, wa.wr[2] - 0.006, 0.044 * bu, 0.016, 0.041 * bu, 'metal_dark', { seg: 10, rings: 5, ao: 0.95 });
        ell(wa.wr[0], wa.wr[1] + 0.055, wa.wr[2] + 0.035, 0.02, 0.02, 0.006, 'metal_steel', { seg: 8, rings: 4, ao: 0.95 });
      }
      // Léo : fermeture éclair, col montant et écusson d’épaule.
      if (style.collar === 'jacket') {
        for (let i = 0; i < 4; i++) {
          const yy = (1.08 + i * 0.09) * k;
          ell(0.006 * bu, yy, torsoZ(yy) + 0.009, 0.004, 0.005, 0.005, 'metal_steel', { seg: 6, rings: 4, ao: 0.95 });
        }
        const a = armPoints(style, 1);
        use(BONE.ARM_R);
        ell(a.sh[0] + 0.03, a.sh[1] + 0.01, a.sh[2] + 0.025, 0.045, 0.05, 0.02, 'cloth_dark', { seg: 10, rings: 5, ao: 0.9 });
      }
      // Chaussures : lacets et reflet de pointe.
      for (const side of [-1, 1]) {
        use(side < 0 ? BONE.FOOT_L : BONE.FOOT_R);
        ell(side * 0.1 * bu, 0.085, 0.088, 0.026, 0.007, 0.032, 'cloth_light', { seg: 8, rings: 4, ao: 0.86 });
      }
    }
  }

  if (style.blanket) {
    use(BONE.SPINE);
    loft(
      [
        { y: 1.44 * k, rx: 0.12 * bu, rz: 0.098 * bu, square: 2.3 },
        { y: 1.5 * k, rx: 0.092 * bu, rz: 0.08 * bu, square: 2.2 },
      ],
      'cloth_dark',
      { ao: 0.94, seg: 18 },
    );
  }
  return b.finalize();
}

// ── Animation ───────────────────────────────────────────────────────────────

export interface CharAnimState {
  seed: number;
  lookYaw: number;
  lookPitch: number;
  lookW: number;
  talkW: number;
}

export interface CharPoseInput {
  time: number;
  dt: number;
  player: { x: number; y: number; z: number };
  talking: boolean;
  reduceMotion: boolean;
  /** Pale figure gait: lunge intensity 0..1, step progress 0..1, leading leg (-1 left, +1 right). */
  stride?: number;
  step?: number;
  lead?: number;
}

export function createCharState(seed: number): CharAnimState {
  return { seed, lookYaw: 0, lookPitch: 0, lookW: 0, talkW: 0 };
}

const RIG_CACHE = new Map<string, { style: CharStyle; pivots: Float32Array }>();

function rigFor(kind: string, pose: CharPose): { style: CharStyle; pivots: Float32Array } {
  const key = `${kind}:${pose}`;
  let rig = RIG_CACHE.get(key);
  if (!rig) {
    const style = CHAR_STYLES[kind] ?? CHAR_STYLES.leo;
    rig = { style, pivots: makePivots(style, pose) };
    RIG_CACHE.set(key, rig);
  }
  return rig;
}

function gestureEnv(t: number, period: number, start: number, rise: number, hold: number, fall: number): number {
  let f = (t + start) % period;
  if (f < 0) f += period;
  if (f < rise) return smooth(f / rise);
  if (f < rise + hold) return 1;
  if (f < rise + hold + fall) return 1 - smooth((f - rise - hold) / fall);
  return 0;
}

function whisperEnv(t: number, period: number): number {
  let f = t % period;
  if (f < 0) f += period;
  const rise = 0.35;
  const hold = 1.3;
  const fall = 0.45;
  if (f < rise) return smooth(f / rise);
  if (f < rise + hold) return 1;
  if (f < rise + hold + fall) return 1 - smooth((f - rise - hold) / fall);
  return 0;
}

function speech(t: number, sd: number): number {
  const a = Math.max(0, Math.sin(t * 13.0 + sd));
  const b = Math.max(0, Math.sin(t * 8.3 + sd * 1.7 + 0.8));
  const gate = 0.5 + 0.5 * Math.sin(t * 3.1 + sd * 0.6);
  return Math.min(1, (a * 0.6 + b * 0.5) * (0.55 + 0.45 * gate));
}

function blinkAt(t: number, seed: number, kind: string): number {
  const rate = kind === 'ilya' ? 0.16 : 0.3;
  const dur = kind === 'ilya' ? 0.1 : 0.07;
  const base = t * rate + seed * 1.731;
  const i = Math.floor(base);
  const f = base - i;
  const shape = (x: number): number => Math.sin(Math.PI * clamp(x, 0, 1));
  if (f < dur) return shape(f / dur);
  if ((i + Math.round(seed * 10)) % 4 === 0 && f > 0.16 && f < 0.16 + dur) return shape((f - 0.16) / dur);
  return 0;
}

function stepNoise(t: number, seed: number, freq: number): number {
  const x = t * freq + seed * 7.13;
  const i = Math.floor(x);
  const f = x - i;
  const h = (n: number): number => {
    const v = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const a = h(i);
  const b = h(i + 1);
  const w = smooth(clamp((f - 0.78) / 0.22, 0, 1));
  return a + (b - a) * w;
}

const _rot = new Float32Array(CHAR_BONES * 3);
const _tr = new Float32Array(CHAR_BONES * 3);
const _rMat = new Float32Array(CHAR_BONES * 9);
const _aR = new Float32Array(CHAR_BONES * 9);
const _aT = new Float32Array(CHAR_BONES * 3);

/** Row-major rotation matrix R = Ry(ry) * Rx(rx) * Rz(rz). */
function eulerToMat(rx: number, ry: number, rz: number, out: Float32Array, o: number): void {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  out[o] = cy * cz + sy * sx * sz;
  out[o + 1] = -cy * sz + sy * sx * cz;
  out[o + 2] = sy * cx;
  out[o + 3] = cx * sz;
  out[o + 4] = cx * cz;
  out[o + 5] = -sx;
  out[o + 6] = -sy * cz + cy * sx * sz;
  out[o + 7] = sy * sz + cy * sx * cz;
  out[o + 8] = cy * cx;
}

/** Forward kinematics: fills 24 world-space skin matrices (column-major mat4). */
function fk(piv: Float32Array, root: { x: number; z: number; yaw: number }, out: Float32Array): void {
  for (let b = 0; b < CHAR_BONES; b++) {
    const ro = b * 9;
    const o = b * 3;
    eulerToMat(_rot[o], _rot[o + 1], _rot[o + 2], _rMat, ro);
    const par = PARENT[b];
    const px = piv[o], py = piv[o + 1], pz = piv[o + 2];
    let l0: number, l1: number, l2: number;
    if (par < 0) {
      l0 = px + _tr[o];
      l1 = py + _tr[o + 1];
      l2 = pz + _tr[o + 2];
    } else {
      l0 = px - piv[par * 3] + _tr[o];
      l1 = py - piv[par * 3 + 1] + _tr[o + 1];
      l2 = pz - piv[par * 3 + 2] + _tr[o + 2];
    }
    if (par < 0) {
      for (let i = 0; i < 9; i++) _aR[ro + i] = _rMat[ro + i];
      _aT[o] = l0;
      _aT[o + 1] = l1;
      _aT[o + 2] = l2;
    } else {
      const po = par * 9;
      const pt = par * 3;
      const a00 = _aR[po], a01 = _aR[po + 1], a02 = _aR[po + 2];
      const a10 = _aR[po + 3], a11 = _aR[po + 4], a12 = _aR[po + 5];
      const a20 = _aR[po + 6], a21 = _aR[po + 7], a22 = _aR[po + 8];
      const b00 = _rMat[ro], b01 = _rMat[ro + 1], b02 = _rMat[ro + 2];
      const b10 = _rMat[ro + 3], b11 = _rMat[ro + 4], b12 = _rMat[ro + 5];
      const b20 = _rMat[ro + 6], b21 = _rMat[ro + 7], b22 = _rMat[ro + 8];
      _aR[ro] = a00 * b00 + a01 * b10 + a02 * b20;
      _aR[ro + 1] = a00 * b01 + a01 * b11 + a02 * b21;
      _aR[ro + 2] = a00 * b02 + a01 * b12 + a02 * b22;
      _aR[ro + 3] = a10 * b00 + a11 * b10 + a12 * b20;
      _aR[ro + 4] = a10 * b01 + a11 * b11 + a12 * b21;
      _aR[ro + 5] = a10 * b02 + a11 * b12 + a12 * b22;
      _aR[ro + 6] = a20 * b00 + a21 * b10 + a22 * b20;
      _aR[ro + 7] = a20 * b01 + a21 * b11 + a22 * b21;
      _aR[ro + 8] = a20 * b02 + a21 * b12 + a22 * b22;
      _aT[o] = a00 * l0 + a01 * l1 + a02 * l2 + _aT[pt];
      _aT[o + 1] = a10 * l0 + a11 * l1 + a12 * l2 + _aT[pt + 1];
      _aT[o + 2] = a20 * l0 + a21 * l1 + a22 * l2 + _aT[pt + 2];
    }
  }
  const cy = Math.cos(root.yaw);
  const sy = Math.sin(root.yaw);
  for (let b = 0; b < CHAR_BONES; b++) {
    const ro = b * 9;
    const o = b * 3;
    const w = b * 16;
    const r00 = _aR[ro], r01 = _aR[ro + 1], r02 = _aR[ro + 2];
    const r10 = _aR[ro + 3], r11 = _aR[ro + 4], r12 = _aR[ro + 5];
    const r20 = _aR[ro + 6], r21 = _aR[ro + 7], r22 = _aR[ro + 8];
    const px = piv[o], py = piv[o + 1], pz = piv[o + 2];
    const qx = _aT[o] - (r00 * px + r01 * py + r02 * pz);
    const qy = _aT[o + 1] - (r10 * px + r11 * py + r12 * pz);
    const qz = _aT[o + 2] - (r20 * px + r21 * py + r22 * pz);
    const s00 = cy * r00 + sy * r20, s01 = cy * r01 + sy * r21, s02 = cy * r02 + sy * r22;
    const s20 = -sy * r00 + cy * r20, s21 = -sy * r01 + cy * r21, s22 = -sy * r02 + cy * r22;
    out[w] = s00; out[w + 1] = r10; out[w + 2] = s20; out[w + 3] = 0;
    out[w + 4] = s01; out[w + 5] = r11; out[w + 6] = s21; out[w + 7] = 0;
    out[w + 8] = s02; out[w + 9] = r12; out[w + 10] = s22; out[w + 11] = 0;
    out[w + 12] = root.x + cy * qx + sy * qz;
    out[w + 13] = qy;
    out[w + 14] = root.z - sy * qx + cy * qz;
    out[w + 15] = 1;
  }
}

export function poseCharacter(
  kind: string,
  pose: CharPose,
  state: CharAnimState,
  out: Float32Array,
  root: { x: number; z: number; yaw: number },
  input: CharPoseInput,
): void {
  const rig = rigFor(kind, pose);
  const style = rig.style;
  const k = style.height / 1.76;
  const t = input.time;
  const sd = state.seed;
  const dt = clamp(input.dt, 0, 0.1);
  const calm = input.reduceMotion ? 0.35 : 1;

  _rot.fill(0);
  _tr.fill(0);
  const r = (b: number, rx: number, ry: number, rz: number): void => {
    _rot[b * 3] += rx;
    _rot[b * 3 + 1] += ry;
    _rot[b * 3 + 2] += rz;
  };
  const m = (b: number, x: number, y: number, z: number): void => {
    _tr[b * 3] += x;
    _tr[b * 3 + 1] += y;
    _tr[b * 3 + 2] += z;
  };

  // ── Player tracking (head and torso turn toward someone nearby) ──────────
  const dx = input.player.x - root.x;
  const dz = input.player.z - root.z;
  const dist = Math.hypot(dx, dz);
  const cyaw = Math.cos(root.yaw);
  const syaw = Math.sin(root.yaw);
  const lx = dx * cyaw - dz * syaw;
  const lz = dx * syaw + dz * cyaw;
  const ang = Math.atan2(lx, lz);
  const eyeY = (pose === 'seated' ? 1.07 : 1.64) * k;
  const pitchT = -Math.atan2(input.player.y - eyeY, Math.max(0.35, dist));
  const inRange = clamp((7.2 - dist) / 2.4, 0, 1);
  const front = clamp((2.05 - Math.abs(ang)) / 0.55, 0, 1);
  const wantW = kind === 'entity' ? 0 : inRange * front;
  state.lookW += (wantW - state.lookW) * (1 - Math.exp(-dt * 3.2));
  state.lookYaw += (clamp(ang, -1.2, 1.2) - state.lookYaw) * (1 - Math.exp(-dt * 4.2));
  state.lookPitch += (clamp(pitchT, -0.5, 0.55) - state.lookPitch) * (1 - Math.exp(-dt * 4.2));
  state.talkW += ((input.talking && kind !== 'entity' ? 1 : 0) - state.talkW) * (1 - Math.exp(-dt * 6.5));
  const lookW = state.lookW;
  const talkW = state.talkW;

  const blinkLids = (bl: number): void => {
    const travel = 0.0225 * k;
    m(BONE.EYELID_L, 0, -travel * bl, 0.014 * bl);
    m(BONE.EYELID_R, 0, -travel * bl, 0.014 * bl);
  };

  if (kind === 'entity') {
    // ── Pale figure: pendulum sway, breathing catch, snapping head tilts and
    //    a staccato lunge toward the player (one leg leads each step). ──
    const br = (Math.sin(t * 1.45 + sd) + 0.35 * Math.sin(t * 3.7 + sd * 1.7)) * calm;
    const sway = Math.sin(t * 0.82 + sd) * calm;
    const twA = stepNoise(t, sd * 1.31, 0.8) * calm;
    const twB = stepNoise(t, sd * 2.17 + 5.0, 0.62) * calm;
    const twC = stepNoise(t, sd * 0.77 + 9.0, 1.05) * calm;
    const env = 0.45 + 0.55 * Math.max(0, Math.sin(t * 0.47 + sd));
    const stride = clamp(input.stride ?? 0, 0, 1);
    const stepP = clamp(input.step ?? 0, 0, 1);
    const lead = input.lead ?? 1;
    const lift = Math.sin(Math.PI * Math.min(1, stepP / 0.7));
    m(BONE.ROOT, (Math.sin(t * 23.7 + sd) * 0.6 + Math.sin(t * 31.1 + sd * 2.3) * 0.4) * 0.009 * env * calm, 0.002 * Math.sin(t * 1.1 + sd) * calm - 0.018 * stride, (Math.sin(t * 19.3 + sd * 1.7) * 0.6 + Math.sin(t * 27.9 + sd) * 0.4) * 0.007 * env * calm);
    r(BONE.ROOT, 0.02 * br + 0.05 * stride, 0.03 * sway, 0.035 * sway + 0.03 * stride * lead);
    r(BONE.SPINE, 0.13 + 0.05 * br + 0.04 * twC + 0.24 * stride, 0.05 * sway + 0.09 * stride * lead, 0.04 * Math.sin(t * 0.82 + sd + 0.6) * calm + 0.05 * stride * lead);
    m(BONE.SPINE, 0, 0.008 * br, 0);
    r(BONE.HEAD, 0.1 + 0.16 * twB + 0.05 * br - 0.14 * stride, 0.3 * twA + 0.06 * Math.sin(t * 0.5 + sd) * calm - 0.06 * stride * lead, -0.18 + 0.42 * twA + 0.05 * sway + 0.1 * stride * lead);
    r(BONE.JAW, 0.1 + 0.06 * Math.sin(t * 0.9 + sd) * calm + 0.05 * twB + 0.08 * stride, 0, 0);
    for (const side of [-1, 1]) {
      const isL = side < 0;
      const sgn = side;
      const reach = side === lead ? 1 : 0.6;
      r(isL ? BONE.ARM_L : BONE.ARM_R, -0.12 + 0.07 * twC * sgn + 0.05 * Math.sin(t * 1.05 + sd + sgn * 0.7) * calm - 0.42 * stride * reach, 0, sgn * (0.3 + 0.06 * br) + 0.04 * Math.sin(t * 0.82 + sd + 0.4) * calm);
      r(isL ? BONE.FOREARM_L : BONE.FOREARM_R, -0.42 + 0.1 * Math.sin(t * 1.05 + sd + sgn * 0.7 - 0.7) * calm + 0.08 * twC - 0.32 * stride * reach, 0, -sgn * 0.1);
      r(isL ? BONE.HAND_L : BONE.HAND_R, 0.22 + 0.1 * Math.sin(t * 1.3 + sd + sgn) * calm - 0.12 * stride * reach, 0, sgn * 0.08 + 0.08 * Math.sin(t * 0.9 + sd + sgn) * calm);
      r(isL ? BONE.FINGERS_L : BONE.FINGERS_R, -0.3 + 0.22 * (0.5 + 0.5 * Math.sin(t * 0.72 + sd + sgn * 2.1)) * calm - 0.22 * stride * reach, 0, 0);
    }
    // Leading leg swings forward with a bent knee, trailing leg pushes off.
    const leadSwing = 0.58 * stride;
    const leadKnee = 0.85 * lift;
    const trailPush = 0.3 * stride;
    r(BONE.THIGH_L, -0.04 + 0.03 * Math.sin(t * 0.82 + sd) * calm + (lead < 0 ? -leadSwing : trailPush), 0, -0.02);
    r(BONE.SHIN_L, 0.1 + 0.04 * Math.sin(t * 0.82 + sd + 0.5) * calm + (lead < 0 ? leadKnee : 0.22 * stride), 0, 0);
    r(BONE.FOOT_L, -0.04 + (lead < 0 ? -0.25 * lift : 0.14 * stride), 0, 0);
    r(BONE.THIGH_R, 0.06 + 0.03 * Math.sin(t * 0.82 + sd + 1.2) * calm + (lead > 0 ? -leadSwing : trailPush), 0, 0.03);
    r(BONE.SHIN_R, 0.2 + 0.05 * Math.sin(t * 0.82 + sd + 1.7) * calm + (lead > 0 ? leadKnee : 0.22 * stride), 0, 0);
    r(BONE.FOOT_R, -0.1 + (lead > 0 ? -0.25 * lift : 0.14 * stride), 0, 0.06);
    r(BONE.HAIR_BACK, 0.05 * Math.sin(t * 1.1 + sd) * calm + 0.1 * stride, 0, 0.04 * sway);
    r(BONE.HAIR_L, 0.04 * Math.sin(t * 1.3 + sd) * calm + 0.08 * stride, 0, -0.05 + 0.05 * Math.sin(t * 0.9 + sd) * calm);
    r(BONE.HAIR_R, 0.04 * Math.sin(t * 1.3 + sd + 1) * calm + 0.08 * stride, 0, 0.05 + 0.05 * Math.sin(t * 0.9 + sd + 1) * calm);
    fk(rig.pivots, root, out);
    return;
  }

  if (pose === 'seated') {
    // ── Ilya: seated under the blanket, breathing, murmuring, fingers on the concrete ──
    const breath = (Math.sin(t * 2.05 + sd) * 0.75 + Math.sin(t * 3.3 + sd * 1.9 + 0.6) * 0.25) * calm;
    const sway = Math.sin(t * 0.37 + sd) * calm;
    const trem = calm * (0.5 + 0.5 * Math.sin(t * 0.83 + sd * 1.4));
    const whisper = whisperEnv(t, 5.6 + (Math.abs(sd) % 1) * 0.9);
    const syl = Math.max(0, Math.sin(t * 10.5 + sd) * 0.62 + Math.sin(t * 15.1 + sd * 2.1) * 0.38);
    const murmur = whisper * Math.min(1, syl * 1.15);
    const trace = gestureEnv(t + sd * 1.2, 4.3, 0.2, 0.6, 2.0, 0.7) * calm;

    r(BONE.ROOT, 0, 0, 0.018 * sway);
    m(BONE.ROOT, 0, 0.0015 * breath, 0);
    r(BONE.SPINE, 0.115 - 0.035 * breath + 0.3 * lookW * state.lookPitch, 0.22 * lookW * clamp(state.lookYaw, -0.85, 0.85), 0.02 * sway);
    m(BONE.SPINE, 0, 0.007 * breath, 0.002 * breath);
    const headYaw = lookW * clamp(state.lookYaw - 0.22 * lookW * clamp(state.lookYaw, -0.85, 0.85), -0.85, 0.85) + (1 - lookW) * 0.12 * Math.sin(t * 0.21 + sd) * calm;
    r(
      BONE.HEAD,
      0.17 - 0.075 * murmur + 0.7 * lookW * clamp(state.lookPitch, -0.45, 0.35) + 0.015 * Math.sin(t * 9.1 + sd) * calm,
      headYaw,
      0.06 * Math.sin(t * 0.33 + sd) * calm + 0.02 * Math.sin(t * 7.3 + sd) * calm,
    );
    r(BONE.JAW, 0.04 + 0.22 * murmur + 0.05 * lookW * murmur, 0, 0);
    blinkLids(blinkAt(t, sd, 'ilya'));
    r(BONE.HAIR_BACK, 0.03 * Math.sin(t * 1.2 + sd) * calm, 0, 0.025 * sway);
    r(BONE.HAIR_L, 0.025 * Math.sin(t * 1.1 + sd) * calm, 0, 0.02 * sway);
    r(BONE.HAIR_R, 0.025 * Math.sin(t * 1.1 + sd + 0.8) * calm, 0, 0.02 * sway);
    // Left hand resting, trembling, fingers slowly curling.
    r(BONE.FOREARM_L, 0.05 * Math.sin(t * 0.6 + sd) * calm, 0, 0.02 * Math.sin(t * 1.7 + sd) * calm);
    r(BONE.HAND_L, 0.02 * Math.sin(t * 8.3 + sd) * trem, 0, 0.015 * Math.sin(t * 7.1 + sd) * trem);
    r(BONE.FINGERS_L, -0.18 - 0.12 * (0.5 + 0.5 * Math.sin(t * 1.25 + sd)) - 0.04 * Math.sin(t * 9.7 + sd) * trem, 0, 0);
    // Right hand traces numbers on the floor, with bursts of small taps.
    const tap = Math.max(0, Math.sin(t * 10.8 + sd)) ** 4;
    r(BONE.FOREARM_R, 0.05 * Math.sin(t * 10.2 + sd) * trace, 0, 0.03 * Math.cos(t * 2.7 + sd) * trace);
    r(BONE.HAND_R, 0.03 * Math.sin(t * 10.2 + sd) * trace, 0.1 * Math.sin(t * 2.7 + sd) * trace, 0.11 * Math.cos(t * 2.7 + sd) * trace);
    r(BONE.FINGERS_R, -0.1 - 0.14 * trace * (0.5 + 0.5 * Math.sin(t * 4.6 + sd)) + 0.07 * tap * trace, 0, 0.05 * Math.sin(t * 2.7 + sd) * trace);
    m(BONE.HAND_R, 0, 0.009 * trace * (0.5 + 0.5 * Math.sin(t * 5.0 + sd)), 0);
    fk(rig.pivots, root, out);
    return;
  }

  // ── Standing NPCs ─────────────────────────────────────────────────────────
  const breath = Math.sin(t * 1.55 + sd * 1.7) * calm;
  const sway = Math.sin(t * 0.42 + sd * 2.3) * calm;
  const spineYawLook = clamp(state.lookYaw * 0.28, -0.26, 0.26) * lookW;
  const headYawLook = clamp(state.lookYaw - spineYawLook, -0.85, 0.85) * lookW;
  const pitchLook = clamp(state.lookPitch, -0.45, 0.5) * lookW;
  const leanRz = (kind === 'sonia' ? 0.012 : 0.02) * sway;
  const idleYaw = (0.3 * Math.sin(t * 0.3 + sd * 2.0) + 0.1 * Math.sin(t * 0.83 + sd)) * (1 - lookW) * calm;
  const idleTilt = 0.035 * Math.sin(t * 0.47 + sd * 1.1) * calm;

  m(BONE.SPINE, 0, 0.0035 * breath, 0);
  r(BONE.SPINE, -0.004 + 0.011 * breath + 0.22 * pitchLook, spineYawLook, leanRz);
  r(BONE.HEAD, 0.78 * pitchLook - 0.006 * breath, headYawLook + idleYaw, -0.65 * leanRz + idleTilt);
  blinkLids(blinkAt(t, sd, kind));
  r(BONE.JAW, talkW * (0.05 + 0.16 * speech(t, sd)), 0, 0);
  r(BONE.HAIR_BACK, 0.02 * Math.sin(t * 0.9 + sd) * calm, 0, 0.02 * sway);
  r(BONE.HAIR_L, 0.018 * Math.sin(t * 0.85 + sd) * calm, 0, 0.015 * sway);
  r(BONE.HAIR_R, 0.018 * Math.sin(t * 0.85 + sd + 0.9) * calm, 0, 0.015 * sway);

  const talkNod = talkW * (0.025 * Math.sin(t * 2.6 + sd) + 0.02 * speech(t + 0.2, sd));
  r(BONE.HEAD, talkNod, talkW * 0.04 * Math.sin(t * 1.1 + sd * 1.7), 0);

  if (kind === 'sonia') {
    // Arms crossed, finger tapping, stern look.
    r(BONE.ARM_L, -0.4, 0.12, 0.2);
    r(BONE.FOREARM_L, -1.62, 0.92, 0);
    r(BONE.HAND_L, -0.12, 0, 0);
    r(BONE.ARM_R, -0.5, -0.12, -0.2);
    r(BONE.FOREARM_R, -1.46, -0.92, 0);
    r(BONE.HAND_R, -0.12, 0, 0);
    r(BONE.ARM_L, 0.008 * breath, 0, 0.008 * breath);
    r(BONE.ARM_R, 0.008 * breath, 0, -0.008 * breath);
    const tapEnv = gestureEnv(t + sd * 0.8, 6.8, 0.3, 0.3, 1.4, 0.5) * calm;
    const tap = Math.max(0, Math.sin(t * 14.5 + sd)) ** 3;
    r(BONE.FINGERS_R, -0.32 * tap * tapEnv, 0, 0);
    if (talkW > 0.01) {
      r(BONE.HEAD, -0.045 * talkW, 0, 0.04 * talkW);
      r(BONE.HAND_R, -0.15 * talkW * (0.5 + 0.5 * Math.sin(t * 2.4)), 0, 0);
      r(BONE.FINGERS_R, -0.2 * talkW, 0, 0);
    }
  } else if (kind === 'kessler') {
    // Hands behind the back, slow breath, checks his watch / rubs his chin now and then.
    r(BONE.ARM_L, 0.22, 0.05, 0.14);
    r(BONE.FOREARM_L, 0.62, 0, 0.42);
    r(BONE.HAND_L, 0.15, 0, 0.15);
    r(BONE.ARM_R, 0.24, -0.05, -0.14);
    r(BONE.FOREARM_R, 0.66, 0, -0.42);
    r(BONE.HAND_R, 0.15, 0, -0.15);
    r(BONE.ARM_L, 0.012 * breath, 0, 0.014 * breath);
    r(BONE.ARM_R, 0.012 * breath, 0, -0.014 * breath);
    const g = gestureEnv(t + sd * 1.9, 12.5, 0.4, 0.7, 1.5, 0.8) * calm;
    if (g > 0.001) {
      r(BONE.ARM_L, -0.6 * g, 0, -0.2 * g);
      r(BONE.FOREARM_L, -1.75 * g, -0.55 * g, 0);
      r(BONE.HAND_L, -0.35 * g, 0, 0);
      r(BONE.HEAD, 0.12 * g, 0.12 * g, -0.06 * g);
    }
    if (talkW > 0.01) {
      const gs = Math.sin(t * 1.9 + sd) * 0.5 + 0.5;
      r(BONE.ARM_R, -0.25 * talkW, 0, -0.1 * talkW * (0.5 + 0.5 * Math.sin(t * 1.3)));
      r(BONE.FOREARM_R, -0.85 * talkW * (0.55 + 0.45 * gs), 0, 0);
      r(BONE.HAND_R, -0.2 * talkW * gs, 0, 0);
    }
  } else if (kind === 'leo') {
    // Player model, rarely seen: relaxed arms.
    r(BONE.ARM_L, 0.01 * breath + 0.015 * Math.sin(t * 0.5 + sd), 0, 0.03 + 0.012 * breath);
    r(BONE.ARM_R, 0.01 * breath + 0.015 * Math.sin(t * 0.5 + sd + 0.8), 0, -0.03 - 0.012 * breath);
    r(BONE.FOREARM_L, -0.12, 0, 0);
    r(BONE.FOREARM_R, -0.12, 0, 0);
  } else {
    // Inès: hands loosely clasped, tucks a strand of hair, opens her left hand when she talks.
    r(BONE.ARM_L, -0.2, 0.1, 0.15);
    r(BONE.FOREARM_L, -0.72, -0.28, 0);
    r(BONE.HAND_L, 0.05, 0, 0.12);
    r(BONE.ARM_R, -0.24, -0.1, -0.13);
    r(BONE.FOREARM_R, -0.78, 0.28, 0);
    r(BONE.HAND_R, 0.05, 0, -0.12);
    r(BONE.ARM_L, 0.01 * breath + 0.008 * Math.sin(t * 0.52 + sd), 0, 0.012 * breath);
    r(BONE.ARM_R, 0.01 * breath + 0.008 * Math.sin(t * 0.52 + sd + 0.5), 0, -0.012 * breath);
    const g = gestureEnv(t + sd * 1.3, 9.8, 0.5, 0.7, 0.8, 0.9) * calm;
    if (g > 0.001) {
      r(BONE.ARM_R, -0.92 * g, 0.12 * g, 0.22 * g);
      r(BONE.FOREARM_R, -1.72 * g, -0.35 * g, 0);
      r(BONE.HAND_R, 0.15 * g, 0.2 * g, 0);
      r(BONE.HEAD, 0.045 * g, 0.05 * g, 0.1 * g);
      r(BONE.SPINE, 0, 0, -0.025 * g);
    }
    if (talkW > 0.01) {
      const gs = 0.5 + 0.5 * Math.sin(t * 2.1 + sd);
      r(BONE.ARM_L, -0.22 * talkW * gs, 0, -0.08 * talkW * gs);
      r(BONE.FOREARM_L, -0.5 * talkW * gs, 0.3 * talkW * gs, 0);
      r(BONE.HAND_L, -0.2 * talkW * gs, 0, 0);
    }
  }

  fk(rig.pivots, root, out);
}
