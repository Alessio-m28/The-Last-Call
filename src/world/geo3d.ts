/**
 * Small geometry assembler for the WebGL 2 room renderer.
 *
 * Vertex layout (13 floats):
 *   position (3), normal (3), atlas UV (2), AO (1), roughness (1),
 *   emissive (1), animation weight (1), animation phase (1).
 *
 * `emit < 0` marks a lamp diffuser: the fragment shader lights it with the
 * point light of index (-emit - 1), so ceiling panels follow flicker and
 * blackouts exactly like their light source.
 */
import { mat } from './textures3d';

export const VERTEX_STRIDE = 13;

export type Vec3 = [number, number, number];

export interface MeshData {
  vertices: Float32Array;
  count: number;
}

export interface DrawOpts {
  /** Local UVs for the four corners (default: bottom-left, bottom-right, top-right, top-left). */
  uv?: [number, number][];
  /** Sub-rectangle inside the material cell (local UV 0..1). */
  uvSub?: [number, number, number, number];
  /** Divide the quad in pieces of about this size in metres (each maps a full texture cell). */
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

export class MeshBuilder {
  private v: number[] = [];

  get vertexCount(): number {
    return this.v.length / VERTEX_STRIDE;
  }

  finalize(): MeshData {
    return { vertices: new Float32Array(this.v), count: this.v.length / VERTEX_STRIDE };
  }

  private pushVertex(p: Vec3, n: Vec3, u: number, v: number, ao: number, rough: number, emit: number, anim: [number, number]): void {
    const a = this.v;
    a.push(p[0], p[1], p[2], n[0], n[1], n[2], u, v, ao, rough, emit, anim[0], anim[1]);
  }

  private localUvToAtlas(matName: string, lu: number, lv: number, sub?: [number, number, number, number]): [number, number] {
    const m = mat(matName);
    const [u0, v0, u1, v1] = m.uv;
    let a = lu;
    let b = lv;
    if (sub) {
      a = sub[0] + lu * (sub[2] - sub[0]);
      b = sub[1] + lv * (sub[3] - sub[1]);
    }
    return [u0 + a * (u1 - u0), v0 + b * (v1 - v0)];
  }

  /** Emit a single triangle with an explicit outward normal. */
  tri(a: Vec3, b: Vec3, c: Vec3, matName: string, opts: DrawOpts = {}): void {
    const m = mat(matName);
    const rough = opts.rough ?? m.rough;
    const emit = opts.emit ?? m.emit;
    const anim: [number, number] = opts.anim ?? [0, 0];
    let n = opts.normal ?? norm(cross(sub(b, a), sub(c, a)));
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
      const [tu, tv] = this.localUvToAtlas(matName, uvs[i][0], uvs[i][1], opts.uvSub);
      const ao = typeof aoFn === 'function' ? aoFn(p[0], p[1], p[2]) : aoFn;
      this.pushVertex(p, n, tu, tv, ao, rough, emit, anim);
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
      // Flip winding to agree with the requested normal.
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
          const flipV = opts.vary && ((i >> 1) + (j >> 1)) & 1;
          luv = flip
            ? [
                [1, 1],
                [0, 1],
                [0, 0],
                [1, 0],
              ]
            : [
                [0, flipV ? 0 : 1],
                [1, flipV ? 0 : 1],
                [1, flipV ? 1 : 0],
                [0, flipV ? 1 : 0],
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
      this.quad([p0, p3, p2, p1], matName, { ...opts, normal: inv, twoSided: false, uv: opts.uv ? [opts.uv[0], opts.uv[3], opts.uv[2], opts.uv[1]] : undefined });
    }
  }

  private emitQuad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, normal: Vec3, matName: string, luv: [number, number][], opts: DrawOpts): void {
    const m = mat(matName);
    const rough = opts.rough ?? m.rough;
    const emit = opts.emit ?? m.emit;
    const anim: [number, number] = opts.anim ?? [0, 0];
    const aoFn = opts.ao ?? 1;
    const pts = [a, b, c, d];
    const uvAtlas: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      const [tu, tv] = this.localUvToAtlas(matName, luv[i][0], luv[i][1], opts.uvSub);
      uvAtlas.push([tu, tv]);
    }
    // Two triangles, six vertices: the renderer draws non-indexed triangles.
    const order = [0, 1, 2, 0, 2, 3];
    for (const i of order) {
      const p = pts[i];
      const ao = typeof aoFn === 'function' ? aoFn(p[0], p[1], p[2]) : aoFn;
      this.pushVertex(p, normal, uvAtlas[i][0], uvAtlas[i][1], ao, rough, emit, anim);
    }
  }

  // ── primitives ──────────────────────────────────────────────────────────

  /** Axis-aligned box by bounds. Side faces get a bottom-to-top AO gradient. */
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

  /** Axis-aligned box by center and size. */
  box(cx: number, cy: number, cz: number, w: number, h: number, d: number, matName: string, opts: DrawOpts & { aoBottom?: number; aoTop?: number; bottom?: boolean; top?: boolean } = {}): void {
    this.boxMinMax(cx - w / 2, cy - h / 2, cz - d / 2, cx + w / 2, cy + h / 2, cz + d / 2, matName, opts);
  }

  /** Vertical cylinder, base at y0. */
  cylinder(
    cx: number,
    y0: number,
    cz: number,
    r: number,
    h: number,
    matName: string,
    opts: DrawOpts & { segments?: number; rTop?: number; top?: boolean; aoBottom?: number; aoTop?: number } = {},
  ): void {
    const seg = opts.segments ?? 14;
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
      const n = norm([nx, 0, nz]);
      const p0: Vec3 = [cx + c1 * r, y0, cz + s1 * r];
      const p1: Vec3 = [cx + c0 * r, y0, cz + s0 * r];
      const p2: Vec3 = [cx + c0 * r1, y0 + h, cz + s0 * r1];
      const p3: Vec3 = [cx + c1 * r1, y0 + h, cz + s1 * r1];
      const u0 = i / seg;
      const u1 = (i + 1) / seg;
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
        this.tri([cx, y0 + h, cz], p1, p0, matName, { ...opts, normal: [0, 1, 0], ao: 1, uv: [[0.5, 0.5], uvOf(p1), uvOf(p0)] });
      }
    }
  }

  /** Tapered cylinder between two arbitrary points (limbs, pipes, handles). */
  limb(p0: Vec3, p1: Vec3, r0: number, r1: number, matName: string, opts: DrawOpts & { segments?: number; caps?: boolean } = {}): void {
    const seg = opts.segments ?? 10;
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
    for (let i = 0; i < seg; i++) {
      const a0 = ring(p0, r0, i);
      const a1 = ring(p0, r0, i + 1);
      const b0 = ring(p1, r1, i);
      const b1 = ring(p1, r1, i + 1);
      const n = norm([a0.n[0] + a1.n[0], a0.n[1] + a1.n[1], a0.n[2] + a1.n[2]]);
      const u0 = i / seg;
      const u1 = (i + 1) / seg;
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
    if (opts.caps) {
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
  }

  /** Ellipsoid (heads, shoulders, foliage blobs). */
  ellipsoid(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, matName: string, opts: DrawOpts & { seg?: number; rings?: number } = {}): void {
    const seg = opts.seg ?? 12;
    const rings = opts.rings ?? 8;
    const pt = (theta: number, phi: number): { p: Vec3; n: Vec3 } => {
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const p: Vec3 = [cx + rx * cp * ct, cy + ry * sp, cz + rz * cp * st];
      const n = norm([(cp * ct) / rx, sp / ry, (cp * st) / rz]);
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
