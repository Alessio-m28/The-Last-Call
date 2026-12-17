/**
 * Procedural geometry assembler for the WebGL 2 engine.
 *
 * Vertex layout (16 floats = 64 bytes):
 *   position (3), normal (3), uv (2),
 *   misc (4): ao, rough (-1 = use ORM map), emissive, material flags,
 *   anim (2): sway weight, phase,
 *   layer (1): texture-array layer index,
 *   extra (1): bone index for skinned characters (0 = none).
 *
 * `emit < 0` marks a lamp diffuser: the fragment shader lights it with the
 * point light of index (-emit - 1), so ceilings follow flicker and blackouts.
 */
import { mat } from './textures3d';

export const VERTEX_STRIDE = 16;

export type Vec3 = [number, number, number];

export interface MeshData {
  vertices: Float32Array;
  count: number;
}

export interface DrawOpts {
  /** Local UVs for the corners (default: bottom-left, bottom-right, top-right, top-left). */
  uv?: [number, number][];
  /** Sub-rectangle inside the material layer (local UV 0..1). */
  uvSub?: [number, number, number, number];
  /** Divide the quad in pieces of about this size in metres (each maps a full tile). */
  tile?: number;
  /** Flip alternate tiles to break repetition. */
  vary?: boolean;
  ao?: number | ((x: number, y: number, z: number) => number);
  rough?: number;
  emit?: number;
  anim?: [number, number];
  /** Provide the normal (winding is fixed automatically to match it). */
  normal?: Vec3;
  /** Emit the opposite face too (foliage, thin panels). */
  twoSided?: boolean;
  /** Chamfer size for `box()` (default 0.01, 0 disables). */
  bevel?: number;
  /** Extra material flags bitmask. */
  flags?: number;
  /** Bone index for skinned character meshes (0 = static geometry). */
  bone?: number;
}

function norm(v: Vec3): Vec3 {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export interface LoftRing {
  y: number;
  rx: number;
  rz: number;
  /** Centre offset in the local frame (before yaw). */
  ox?: number;
  oz?: number;
  /** Optional per-ring rounded-square exponent (2 = ellipse, 3-4 = squarer torso). */
  square?: number;
}

export class MeshBuilder {
  private v: number[] = [];

  get vertexCount(): number {
    return this.v.length / VERTEX_STRIDE;
  }

  finalize(): MeshData {
    return { vertices: new Float32Array(this.v), count: this.v.length / VERTEX_STRIDE };
  }

  private pushVertex(
    p: Vec3,
    n: Vec3,
    u: number,
    v: number,
    ao: number,
    rough: number,
    emit: number,
    flags: number,
    anim: [number, number],
    layer: number,
    bone: number,
  ): void {
    const a = this.v;
    a.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, ao, rough, emit, flags, anim[0], anim[1], layer, bone);
  }

  private localUv(lu: number, lv: number, sub?: [number, number, number, number]): [number, number] {
    if (!sub) return [lu, lv];
    return [sub[0] + lu * (sub[2] - sub[0]), sub[1] + lv * (sub[3] - sub[1])];
  }

  /** Emit a single triangle with an explicit outward normal. */
  tri(a: Vec3, b: Vec3, c: Vec3, matName: string, opts: DrawOpts = {}): void {
    const m = mat(matName);
    const rough = opts.rough ?? -1;
    const emit = opts.emit ?? m.emit;
    const flags = m.flags | (opts.flags ?? 0);
    const anim: [number, number] = opts.anim ?? [0, 0];
    const bone = opts.bone ?? 0;
    const n = opts.normal ?? norm(cross(sub(b, a), sub(c, a)));
    if (opts.normal) {
      const cn = cross(sub(b, a), sub(c, a));
      if (dot(cn, n) < 0) {
        const t = b;
        b = c;
        c = t;
      }
    }
    const uvs: [number, number][] = opts.uv ?? [
      [0, 1],
      [1, 1],
      [0, 0],
    ];
    const pts: Vec3[] = [a, b, c];
    const aoFn = opts.ao ?? 1;
    for (let i = 0; i < 3; i++) {
      const p = pts[i];
      const [tu, tv] = this.localUv(uvs[i][0], uvs[i][1], opts.uvSub);
      const ao = typeof aoFn === 'function' ? aoFn(p[0], p[1], p[2]) : aoFn;
      this.pushVertex(p, n, tu, tv, ao, rough, emit, flags, anim, m.layer, bone);
    }
  }

  /**
   * Emit a quad given in CCW order seen from the visible side.
   * Default UVs put v = 1 at the bottom and v = 0 at the top (upright image).
   */
  quad(pts: [Vec3, Vec3, Vec3, Vec3], matName: string, opts: DrawOpts = {}): void {
    let [p0, p1, p2, p3] = pts;
    const baseNormal = opts.normal ?? norm(cross(sub(p1, p0), sub(p2, p0)));
    if (opts.normal && dot(cross(sub(p1, p0), sub(p2, p0)), opts.normal) < 0) {
      const tmp = p1;
      p1 = p3;
      p3 = tmp;
    }
    const tile = opts.tile ?? 0;
    const e1 = sub(p1, p0);
    const e2 = sub(p3, p0);
    const len1 = Math.hypot(e1[0], e1[1], e1[2]);
    const len2 = Math.hypot(e2[0], e2[1], e2[2]);
    const nu = tile > 0 ? Math.max(1, Math.round(len1 / tile)) : 1;
    const nv = tile > 0 ? Math.max(1, Math.round(len2 / tile)) : 1;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const u0 = i / nu;
        const u1 = (i + 1) / nu;
        const v0 = j / nv;
        const v1 = (j + 1) / nv;
        const at = (fu: number, fv: number): Vec3 => [
          p0[0] + e1[0] * fu + e2[0] * fv,
          p0[1] + e1[1] * fu + e2[1] * fv,
          p0[2] + e1[2] * fu + e2[2] * fv,
        ];
        const a = at(u0, v0);
        const b = at(u1, v0);
        const c = at(u1, v1);
        const d = at(u0, v1);
        let luv: [number, number][];
        if (opts.uv && nu === 1 && nv === 1) {
          luv = opts.uv;
        } else if (tile > 0) {
          const flip = opts.vary && ((i + j) & 1) === 1;
          const flipV = opts.vary && (((i >> 1) + (j >> 1)) & 1) === 1;
          const uu = nu > 1 ? (u1 - u0) * nu : 1;
          const vv = nv > 1 ? (v1 - v0) * nv : 1;
          luv = flip
            ? [
                [uu, vv],
                [0, vv],
                [0, 0],
                [uu, 0],
              ]
            : [
                [0, flipV ? 0 : vv],
                [uu, flipV ? 0 : vv],
                [uu, flipV ? vv : 0],
                [0, flipV ? vv : 0],
              ];
        } else {
          luv = [
            [u0, 1 - v0],
            [u1, 1 - v0],
            [u1, 1 - v1],
            [u0, 1 - v1],
          ];
        }
        this.emitQuad(a, b, c, d, baseNormal, matName, luv, opts);
      }
    }
    if (opts.twoSided) {
      const inv: Vec3 = [-baseNormal[0], -baseNormal[1], -baseNormal[2]];
      this.quad([p0, p3, p2, p1], matName, {
        ...opts,
        normal: inv,
        twoSided: false,
        uv: opts.uv ? [opts.uv[0], opts.uv[3], opts.uv[2], opts.uv[1]] : undefined,
      });
    }
  }

  private emitQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, normal: Vec3, matName: string, luv: [number, number][], opts: DrawOpts): void {
    const m = mat(matName);
    const rough = opts.rough ?? -1;
    const emit = opts.emit ?? m.emit;
    const flags = m.flags | (opts.flags ?? 0);
    const anim: [number, number] = opts.anim ?? [0, 0];
    const bone = opts.bone ?? 0;
    const aoFn = opts.ao ?? 1;
    const pts = [a, b, c, d];
    const uv: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      uv.push(this.localUv(luv[i][0], luv[i][1], opts.uvSub));
    }
    const order = [0, 1, 2, 0, 2, 3];
    for (const i of order) {
      const p = pts[i];
      const ao = typeof aoFn === 'function' ? aoFn(p[0], p[1], p[2]) : aoFn;
      this.pushVertex(p, normal, uv[i][0], uv[i][1], ao, rough, emit, flags, anim, m.layer, bone);
    }
  }

  // ── primitives ──────────────────────────────────────────────────────────

  /** Axis-aligned box by bounds (flat faces). Side faces get a bottom-to-top AO gradient. */
  boxMinMax(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    matName: string,
    opts: DrawOpts & { aoBottom?: number; aoTop?: number; bottom?: boolean; top?: boolean } = {},
  ): void {
    const aoBottom = opts.aoBottom ?? 0.72;
    const aoTop = opts.aoTop ?? 1;
    const sideAo = (x: number, y: number, z: number): number => {
      const t = Math.min(1, Math.max(0, (y - y0) / Math.max(0.0001, y1 - y0)));
      const base = aoBottom + (aoTop - aoBottom) * t;
      const fn = opts.ao;
      if (typeof fn === 'function') return base * fn(x, y, z);
      if (typeof fn === 'number') return base * fn;
      return base;
    };
    const side: DrawOpts = { ...opts, ao: sideAo };
    // +Z
    this.quad(
      [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ],
      matName,
      side,
    );
    // -Z
    this.quad(
      [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ],
      matName,
      side,
    );
    // +X
    this.quad(
      [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ],
      matName,
      side,
    );
    // -X
    this.quad(
      [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ],
      matName,
      side,
    );
    const capOpts: DrawOpts = { ...opts, ao: opts.ao ?? 1 };
    if (opts.top !== false) {
      this.quad(
        [
          [x0, y1, z1],
          [x1, y1, z1],
          [x1, y1, z0],
          [x0, y1, z0],
        ],
        matName,
        capOpts,
      );
    }
    if (opts.bottom) {
      this.quad(
        [
          [x0, y0, z0],
          [x1, y0, z0],
          [x1, y0, z1],
          [x0, y0, z1],
        ],
        matName,
        capOpts,
      );
    }
  }

  /** Chamfered box by bounds: 6 inset faces, 12 edge bevels and 8 corner triangles. */
  chamferBoxMinMax(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    matName: string,
    b: number,
    opts: DrawOpts & { aoBottom?: number; aoTop?: number; bottom?: boolean; top?: boolean } = {},
  ): void {
    const maxB = Math.min((x1 - x0) * 0.32, (y1 - y0) * 0.32, (z1 - z0) * 0.32);
    const be = Math.max(0, Math.min(b, maxB));
    if (be < 0.0005) {
      this.boxMinMax(x0, y0, z0, x1, y1, z1, matName, opts);
      return;
    }
    const aoBottom = opts.aoBottom ?? 0.74;
    const aoTop = opts.aoTop ?? 1;
    const baseAo = opts.ao;
    const aoFor = (y: number): number | ((x: number, yy: number, z: number) => number) => {
      const t = Math.min(1, Math.max(0, (y - y0) / Math.max(0.0001, y1 - y0)));
      const base = aoBottom + (aoTop - aoBottom) * t;
      if (typeof baseAo === 'function') return (x, yy, z) => base * (baseAo as (x: number, y: number, z: number) => number)(x, yy, z);
      if (typeof baseAo === 'number') return base * baseAo;
      return base;
    };
    const faceOpts = { ...opts, bevel: 0 };
    const capOpts: DrawOpts = { ...faceOpts, ao: baseAo ?? 1 };
    const ix0 = x0 + be;
    const ix1 = x1 - be;
    const iy0 = y0 + be;
    const iy1 = y1 - be;
    const iz0 = z0 + be;
    const iz1 = z1 - be;
    // Six inset faces.
    this.quad(
      [
        [ix0, iy0, z1],
        [ix1, iy0, z1],
        [ix1, iy1, z1],
        [ix0, iy1, z1],
      ],
      matName,
      { ...faceOpts, ao: aoFor(iy0), normal: [0, 0, 1] },
    );
    this.quad(
      [
        [ix1, iy0, z0],
        [ix0, iy0, z0],
        [ix0, iy1, z0],
        [ix1, iy1, z0],
      ],
      matName,
      { ...faceOpts, ao: aoFor(iy0), normal: [0, 0, -1] },
    );
    this.quad(
      [
        [x1, iy0, iz1],
        [x1, iy0, iz0],
        [x1, iy1, iz0],
        [x1, iy1, iz1],
      ],
      matName,
      { ...faceOpts, ao: aoFor(iy0), normal: [1, 0, 0] },
    );
    this.quad(
      [
        [x0, iy0, iz0],
        [x0, iy0, iz1],
        [x0, iy1, iz1],
        [x0, iy1, iz0],
      ],
      matName,
      { ...faceOpts, ao: aoFor(iy0), normal: [-1, 0, 0] },
    );
    if (opts.top !== false) {
      this.quad(
        [
          [ix0, y1, iz1],
          [ix1, y1, iz1],
          [ix1, y1, iz0],
          [ix0, y1, iz0],
        ],
        matName,
        { ...capOpts, normal: [0, 1, 0] },
      );
    }
    if (opts.bottom) {
      this.quad(
        [
          [ix0, y0, iz0],
          [ix1, y0, iz0],
          [ix1, y0, iz1],
          [ix0, y0, iz1],
        ],
        matName,
        { ...capOpts, normal: [0, -1, 0] },
      );
    }
    // Edge bevels: edges parallel to X, Y and Z.
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const yo = sy > 0 ? y1 : y0;
        const yi = sy > 0 ? iy1 : iy0;
        const zo = sz > 0 ? z1 : z0;
        const zi = sz > 0 ? iz1 : iz0;
        this.quad(
          [
            [x0, yo, zi],
            [x1, yo, zi],
            [x1, yi, zo],
            [x0, yi, zo],
          ],
          matName,
          { ...faceOpts, normal: [0, sy, sz], ao: aoFor((yo + yi) / 2) },
        );
      }
    }
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const xo = sx > 0 ? x1 : x0;
        const xi = sx > 0 ? ix1 : ix0;
        const zo = sz > 0 ? z1 : z0;
        const zi = sz > 0 ? iz1 : iz0;
        this.quad(
          [
            [xi, y0, zo],
            [xi, y1, zo],
            [xo, y1, zi],
            [xo, y0, zi],
          ],
          matName,
          { ...faceOpts, normal: [sx, 0, sz], ao: baseAo ?? 0.9 },
        );
      }
    }
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const xo = sx > 0 ? x1 : x0;
        const xi = sx > 0 ? ix1 : ix0;
        const yo = sy > 0 ? y1 : y0;
        const yi = sy > 0 ? iy1 : iy0;
        this.quad(
          [
            [xo, yi, iz0],
            [xo, yi, iz1],
            [xi, yo, iz1],
            [xi, yo, iz0],
          ],
          matName,
          { ...faceOpts, normal: [sx, sy, 0], ao: aoFor((yo + yi) / 2) },
        );
      }
    }
    // Corner triangles.
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const xo = sx > 0 ? x1 : x0;
          const xi = sx > 0 ? ix1 : ix0;
          const yo = sy > 0 ? y1 : y0;
          const yi = sy > 0 ? iy1 : iy0;
          const zo = sz > 0 ? z1 : z0;
          const zi = sz > 0 ? iz1 : iz0;
          const n = norm([sx, sy, sz]);
          this.tri(
            [xo, yi, zi],
            [xi, yo, zi],
            [xi, yi, zo],
            matName,
            { ...faceOpts, normal: n, emit: opts.emit, ao: aoFor((yo + yi) / 2) },
          );
        }
      }
    }
  }

  /** Chamfered axis-aligned box by center and size. */
  box(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    matName: string,
    opts: DrawOpts & { aoBottom?: number; aoTop?: number; bottom?: boolean; top?: boolean } = {},
  ): void {
    const bevel = opts.bevel ?? 0.012;
    this.chamferBoxMinMax(cx - w / 2, cy - h / 2, cz - d / 2, cx + w / 2, cy + h / 2, cz + d / 2, matName, bevel, opts);
  }

  /** Vertical cylinder, base at y0. */
  cylinder(
    cx: number,
    y0: number,
    cz: number,
    r: number,
    h: number,
    matName: string,
    opts: DrawOpts & { segments?: number; rTop?: number; top?: boolean; aoBottom?: number; aoTop?: number; bottom?: boolean } = {},
  ): void {
    const seg = opts.segments ?? 16;
    const r1 = opts.rTop ?? r;
    const aoBottom = opts.aoBottom ?? 0.72;
    const aoTop = opts.aoTop ?? 1;
    const baseAo = opts.ao;
    const aoFn = (x: number, y: number, z: number): number => {
      const t = h > 0 ? Math.min(1, Math.max(0, (y - y0) / h)) : 0;
      const grad = aoBottom + (aoTop - aoBottom) * t;
      const extra = typeof baseAo === 'function' ? baseAo(x, y, z) : typeof baseAo === 'number' ? baseAo : 1;
      return grad * extra;
    };
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      const a1 = ((i + 1) / seg) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const nx = (c0 + c1) / 2;
      const nz = (s0 + s1) / 2;
      const n = norm([nx * r1, (r - r1) * 0.6, nz * r1]);
      const p0: Vec3 = [cx + c1 * r, y0, cz + s1 * r];
      const p1: Vec3 = [cx + c0 * r, y0, cz + s0 * r];
      const p2: Vec3 = [cx + c0 * r1, y0 + h, cz + s0 * r1];
      const p3: Vec3 = [cx + c1 * r1, y0 + h, cz + s1 * r1];
      const u0 = (i / seg) * (seg / 12);
      const u1 = ((i + 1) / seg) * (seg / 12);
      this.quad([p0, p1, p2, p3], matName, {
        ...opts,
        normal: n,
        ao: aoFn,
        uv: [
          [u1, 1],
          [u0, 1],
          [u0, 0],
          [u1, 0],
        ],
      });
    }
    if (opts.top !== false) {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        const p1: Vec3 = [cx + Math.cos(a1) * r1, y0 + h, cz + Math.sin(a1) * r1];
        const p0: Vec3 = [cx + Math.cos(a0) * r1, y0 + h, cz + Math.sin(a0) * r1];
        const uvOf = (p: Vec3): [number, number] => [0.5 + (p[0] - cx) / (r1 * 2 || 1), 0.5 + (p[2] - cz) / (r1 * 2 || 1)];
        this.tri([cx, y0 + h, cz], p1, p0, matName, { ...opts, normal: [0, 1, 0], ao: opts.ao ?? 1, uv: [[0.5, 0.5], uvOf(p1), uvOf(p0)] });
      }
    }
    if (opts.bottom) {
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2;
        const a1 = ((i + 1) / seg) * Math.PI * 2;
        const p1: Vec3 = [cx + Math.cos(a1) * r, y0, cz + Math.sin(a1) * r];
        const p0: Vec3 = [cx + Math.cos(a0) * r, y0, cz + Math.sin(a0) * r];
        const uvOf = (p: Vec3): [number, number] => [0.5 + (p[0] - cx) / (r * 2 || 1), 0.5 + (p[2] - cz) / (r * 2 || 1)];
        this.tri([cx, y0, cz], p0, p1, matName, { ...opts, normal: [0, -1, 0], ao: opts.ao ?? 1, uv: [[0.5, 0.5], uvOf(p0), uvOf(p1)] });
      }
    }
  }

  /** Tapered cylinder between two arbitrary points (limbs, pipes, handles). */
  limb(p0: Vec3, p1: Vec3, r0: number, r1: number, matName: string, opts: DrawOpts & { segments?: number; caps?: boolean; roundCaps?: boolean } = {}): void {
    const seg = opts.segments ?? 12;
    const axis = norm(sub(p1, p0));
    const helper: Vec3 = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const uAxis = norm(cross(axis, helper));
    const vAxis = norm(cross(axis, uAxis));
    const ring = (c: Vec3, r: number, i: number): { p: Vec3; n: Vec3 } => {
      const a = (i / seg) * Math.PI * 2;
      const dx = uAxis[0] * Math.cos(a) + vAxis[0] * Math.sin(a);
      const dy = uAxis[1] * Math.cos(a) + vAxis[1] * Math.sin(a);
      const dz = uAxis[2] * Math.cos(a) + vAxis[2] * Math.sin(a);
      return { p: [c[0] + dx * r, c[1] + dy * r, c[2] + dz * r], n: [dx, dy, dz] };
    };
    const slope = (r0 - r1) / Math.max(0.0001, Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]));
    for (let i = 0; i < seg; i++) {
      const a0 = ring(p0, r0, i);
      const a1 = ring(p0, r0, i + 1);
      const b0 = ring(p1, r1, i);
      const b1 = ring(p1, r1, i + 1);
      const ax = a0.n[0] + a1.n[0];
      const ay = a0.n[1] + a1.n[1];
      const az = a0.n[2] + a1.n[2];
      const n = norm([ax + axis[0] * slope, ay + axis[1] * slope, az + axis[2] * slope]);
      const u0 = (i / seg) * (seg / 10);
      const u1 = ((i + 1) / seg) * (seg / 10);
      const ao = opts.ao ?? 1;
      this.quad([a1.p, a0.p, b0.p, b1.p], matName, {
        ...opts,
        normal: n,
        ao,
        uv: [
          [u1, 1],
          [u0, 1],
          [u0, 0],
          [u1, 0],
        ],
      });
    }
    if (opts.caps || opts.roundCaps) {
      const cap = (c: Vec3, r: number, n: Vec3, flip: boolean) => {
        for (let i = 0; i < seg; i++) {
          const q0 = ring(c, r, i).p;
          const q1 = ring(c, r, i + 1).p;
          const uv0: [number, number] = [0.5, 0.5];
          const uv1: [number, number] = [0.5 + Math.cos(((i + 1) / seg) * Math.PI * 2) * 0.5, 0.5 + Math.sin(((i + 1) / seg) * Math.PI * 2) * 0.5];
          const uv2: [number, number] = [0.5 + Math.cos((i / seg) * Math.PI * 2) * 0.5, 0.5 + Math.sin((i / seg) * Math.PI * 2) * 0.5];
          if (flip) this.tri(c, q1, q0, matName, { ...opts, normal: n, ao: opts.ao ?? 1, uv: [uv0, uv1, uv2] });
          else this.tri(c, q0, q1, matName, { ...opts, normal: n, ao: opts.ao ?? 1, uv: [uv0, uv2, uv1] });
        }
      };
      cap(p0, r0, [-axis[0], -axis[1], -axis[2]], true);
      cap(p1, r1, axis, false);
    }
    if (opts.roundCaps) {
      const m = opts.ao ?? 1;
      this.ellipsoid(p0[0], p0[1], p0[2], r0, r0, r0, matName, { ...opts, ao: m, seg: Math.max(10, seg), rings: 7 });
      this.ellipsoid(p1[0], p1[1], p1[2], r1, r1, r1, matName, { ...opts, ao: m, seg: Math.max(10, seg), rings: 7 });
    }
  }

  /** Ellipsoid (heads, shoulders, foliage blobs) with optional vertical squash profile. */
  ellipsoid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    matName: string,
    opts: DrawOpts & { seg?: number; rings?: number; profile?: (t: number) => number; yaw?: number } = {},
  ): void {
    const seg = opts.seg ?? 14;
    const rings = opts.rings ?? 9;
    const yc = Math.cos(opts.yaw ?? 0);
    const ys = Math.sin(opts.yaw ?? 0);
    const pt = (theta: number, phi: number): { p: Vec3; n: Vec3 } => {
      const sp = Math.sin(phi);
      const cp = Math.cos(phi);
      const prof = opts.profile ? opts.profile(sp) : 1;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const lx = rx * cp * ct * prof;
      const lz = rz * cp * st * prof;
      const p: Vec3 = [cx + lx * yc + lz * ys, cy + ry * sp, cz - lx * ys + lz * yc];
      const nlx = (cp * ct) / rx;
      const nlz = (cp * st) / rz;
      const n = norm([nlx * yc + nlz * ys, sp / ry, -nlx * ys + nlz * yc]);
      return { p, n };
    };
    for (let r = 0; r < rings; r++) {
      const phi0 = -Math.PI / 2 + (r / rings) * Math.PI;
      const phi1 = -Math.PI / 2 + ((r + 1) / rings) * Math.PI;
      for (let s = 0; s < seg; s++) {
        const th0 = (s / seg) * Math.PI * 2;
        const th1 = ((s + 1) / seg) * Math.PI * 2;
        const q00 = pt(th0, phi0);
        const q01 = pt(th0, phi1);
        const q10 = pt(th1, phi0);
        const q11 = pt(th1, phi1);
        const n = norm([q00.n[0] + q11.n[0], q00.n[1] + q11.n[1], q00.n[2] + q11.n[2]]);
        const ao = opts.ao ?? 1;
        this.quad([q10.p, q00.p, q01.p, q11.p], matName, {
          ...opts,
          normal: n,
          ao,
          uv: [
            [(s + 1) / seg, 1 - r / rings],
            [s / seg, 1 - r / rings],
            [s / seg, 1 - (r + 1) / rings],
            [(s + 1) / seg, 1 - (r + 1) / rings],
          ],
        });
      }
    }
  }

  /**
   * Smooth vertical loft (torso, head, draped cloth): stacked elliptical rings
   * with tangent-derived normals. The local frame is rotated by `yaw` around Y
   * and placed at (cx, cz).
   */
  loft(cx: number, cz: number, yaw: number, rings: LoftRing[], matName: string, opts: DrawOpts & { seg?: number; capTop?: boolean; capBottom?: boolean } = {}): void {
    const seg = opts.seg ?? 18;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const n = rings.length;
    const world = (i: number, j: number): Vec3 => {
      const r = rings[i];
      const a = (j / seg) * Math.PI * 2;
      let ct = Math.cos(a);
      let st = Math.sin(a);
      if (r.square && r.square !== 2) {
        const e = 2 / r.square;
        const sx = Math.sign(ct) * Math.pow(Math.abs(ct), e);
        const sz = Math.sign(st) * Math.pow(Math.abs(st), e);
        ct = sx;
        st = sz;
      }
      const lx = (r.ox ?? 0) + ct * r.rx;
      const lz = (r.oz ?? 0) + st * r.rz;
      return [cx + lx * c + lz * s, r.y, cz - lx * s + lz * c];
    };
    const aof = opts.ao ?? 1;
    const aoAt = (y: number): number => {
      if (typeof aof === 'function') return y;
      return aof;
    };
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < seg; j++) {
        const p00 = world(i, j);
        const p01 = world(i, j + 1);
        const p10 = world(i + 1, j);
        const p11 = world(i + 1, j + 1);
        const jm = (j + seg - 1) % seg;
        const jp = (j + 1) % seg;
        const du: Vec3 = [p01[0] - world(i, jm)[0], p01[1] - world(i, jm)[1], p01[2] - world(i, jm)[2]];
        const i0 = Math.max(0, i - 1);
        const i1 = Math.min(n - 1, i + 2);
        const wTop = world(i1, j);
        const wBot = world(i0, j);
        const dv: Vec3 = [wTop[0] - wBot[0], wTop[1] - wBot[1], wTop[2] - wBot[2]];
        void jp;
        let nrm = norm(cross(dv, du));
        // Fallback for degenerate rings.
        if (!Number.isFinite(nrm[0])) nrm = [0, 0, 1];
        const u0 = j / seg;
        const u1 = (j + 1) / seg;
        const v0 = i / (n - 1);
        const v1 = (i + 1) / (n - 1);
        const ao = typeof aof === 'function' ? aof((p00[0] + p11[0]) / 2, (p00[1] + p11[1]) / 2, (p00[2] + p11[2]) / 2) : aoAt(p00[1]);
        this.quad([p10, p00, p01, p11], matName, {
          ...opts,
          normal: nrm,
          ao,
          uv: [
            [u0, 1 - v1],
            [u0, 1 - v0],
            [u1, 1 - v0],
            [u1, 1 - v1],
          ],
        });
      }
    }
    const cap = (ringIdx: number, up: boolean) => {
      const r = rings[ringIdx];
      const cy = r.y;
      for (let j = 0; j < seg; j++) {
        const p1 = world(ringIdx, j);
        const p2 = world(ringIdx, (j + 1) % seg);
        const center: Vec3 = [cx + (r.ox ?? 0) * c + (r.oz ?? 0) * s, cy, cz - (r.ox ?? 0) * s + (r.oz ?? 0) * c];
        const nrm: Vec3 = up ? [0, 1, 0] : [0, -1, 0];
        const ao = typeof aof === 'function' ? aof(center[0], center[1], center[2]) : aof;
        const uvC: [number, number] = [0.5, 0.5];
        const uv1: [number, number] = [0.5 + Math.cos(((j + 1) / seg) * Math.PI * 2) * 0.5, 0.5 + Math.sin(((j + 1) / seg) * Math.PI * 2) * 0.5];
        const uv2: [number, number] = [0.5 + Math.cos((j / seg) * Math.PI * 2) * 0.5, 0.5 + Math.sin((j / seg) * Math.PI * 2) * 0.5];
        if (up) this.tri(center, p2, p1, matName, { ...opts, normal: nrm, ao, uv: [uvC, uv1, uv2] });
        else this.tri(center, p1, p2, matName, { ...opts, normal: nrm, ao, uv: [uvC, uv2, uv1] });
      }
    };
    if (opts.capTop) cap(n - 1, true);
    if (opts.capBottom) cap(0, false);
  }

  /** Flat ring / torus-like band (collars, cuffs, belts). */
  band(cx: number, y: number, cz: number, yaw: number, rx: number, rz: number, thick: number, height: number, matName: string, opts: DrawOpts & { seg?: number } = {}): void {
    const seg = opts.seg ?? 16;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const inner = (j: number, top: boolean): Vec3 => {
      const a = (j / seg) * Math.PI * 2;
      const lx = Math.cos(a) * (rx - thick);
      const lz = Math.sin(a) * (rz - thick);
      return [cx + lx * c + lz * s, y + (top ? height / 2 : -height / 2), cz - lx * s + lz * c];
    };
    for (let j = 0; j < seg; j++) {
      const o0 = (top: boolean): Vec3 => {
        const a = (j / seg) * Math.PI * 2;
        const lx = Math.cos(a) * rx;
        const lz = Math.sin(a) * rz;
        return [cx + lx * c + lz * s, y + (top ? height / 2 : -height / 2), cz - lx * s + lz * c];
      };
      const o1 = (top: boolean): Vec3 => {
        const a = ((j + 1) / seg) * Math.PI * 2;
        const lx = Math.cos(a) * rx;
        const lz = Math.sin(a) * rz;
        return [cx + lx * c + lz * s, y + (top ? height / 2 : -height / 2), cz - lx * s + lz * c];
      };
      // Outer wall.
      const na = ((j + 0.5) / seg) * Math.PI * 2;
      const nOut: Vec3 = [Math.cos(na) * c + Math.sin(na) * s, 0, -Math.cos(na) * s + Math.sin(na) * c];
      this.quad([o1(false), o0(false), o0(true), o1(true)], matName, { ...opts, normal: nOut, ao: opts.ao ?? 1 });
      // Top rim.
      this.quad([o1(true), o0(true), inner(j, true), inner(j + 1, true)], matName, { ...opts, normal: [0, 1, 0], ao: opts.ao ?? 1 });
    }
  }
}

export function mergeMeshes(parts: MeshData[]): MeshData {
  let total = 0;
  for (const p of parts) total += p.count;
  const vertices = new Float32Array(total * VERTEX_STRIDE);
  let off = 0;
  for (const p of parts) {
    vertices.set(p.vertices, off);
    off += p.vertices.length;
  }
  return { vertices, count: total };
}
