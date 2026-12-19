/**
 * Turns the 2D room definitions (rooms.ts) into 3D world geometry.
 *
 * Walls, floors, ceilings, doors, furniture, wall-mounted props, characters,
 * gore decals and the pale figure are all assembled into a small number of
 * static meshes per room. The same pass produces the colliders, hotspots,
 * doors and lights used by the first-person controller.
 */
import type { GameState } from '../core/types';
import { unlockedRooms } from '../core/state';
import { MeshBuilder, type DrawOpts, type MeshData, type Vec3 } from './geo3d';
import { signRowUV } from './textures3d';
import { buildCharacterMesh, CHAR_STYLES, type CharPose } from './characters3d';
import type { Dir, FloorKind, HotspotDef, PropDef, RoomDef } from './rooms';

export interface ColliderBox {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export interface ColliderCircle {
  x: number;
  z: number;
  r: number;
}

export interface RoomLightDef {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  range: number;
  flicker: number;
  phase: number;
  /** Index in the renderer light array, only for ceiling lamp emitters. */
  lamp?: boolean;
}

export interface HotspotRuntime {
  id: string;
  label: string;
  action: string;
  x: number;
  z: number;
  y: number;
  reach: number;
}

export interface DoorRuntime {
  x: number;
  z: number;
  nx: number;
  nz: number;
  label: string;
  to: string;
  sealed: boolean;
  spawnX: number;
  spawnY: number;
}

export interface CharacterUnit {
  /** Stable runtime key (e.g. "npc:ines", "entity"). */
  key: string;
  /** Style id in CHAR_STYLES (ines, sonia, kessler, ilya, leo, entity). */
  kind: string;
  pose: CharPose;
  /** Skinned mesh in model space (origin at the feet, facing +Z). */
  mesh: MeshData;
  x: number;
  z: number;
  yaw: number;
  seed: number;
}

export interface BuiltRoom {
  staticMesh: MeshData;
  decalMesh: MeshData;
  characters: CharacterUnit[];
  entitySpawn: { x: number; z: number; yaw: number } | null;
  marker: { x: number; y: number; z: number } | null;
  lights: RoomLightDef[];
  boxes: ColliderBox[];
  circles: ColliderCircle[];
  hotspots: HotspotRuntime[];
  doors: DoorRuntime[];
  bloodSpots: { x: number; z: number; seen: boolean }[];
  wallGrid: boolean[][];
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
  centroid: { x: number; z: number };
  wallHeight: number;
  floor: FloorKind;
  rain: boolean;
  /** v5.1 — 0 none, 1 rain, 2 storm, 3 light snow (mirrors the window shader). */
  weather: number;
}

/** v5.1 — météo de la nuit : pluie, orage (nuit 4) ou neige légère (nuit 3).
 * v5.2 — la nuit 7 a sa propre météo : « nuit blanche » (tempête de neige blanche, code 4). */
export function weatherForNight(night: number): number {
  if (night === 7) return 4;
  if (night === 3) return 3;
  if (night === 4) return 2;
  return 1;
}
export function weatherName(night: number): string {
  const w = weatherForNight(night);
  return w === 2 ? 'storm' : w === 3 ? 'snow' : w === 4 ? 'whiteout' : 'rain';
}

const GW = 26;
const GH = 15;
const WALL_HEIGHTS: Record<string, number> = {
  accueil: 3.1,
  salle: 3.2,
  couloir: 2.7,
  bureau: 3.0,
  repos: 2.9,
  sanitaires: 2.8,
  surveillance: 2.9,
  archives: 2.7,
  technique: 2.6,
  vestiaire: 2.8,
  palier: 2.9,
  sous_sol: 2.6,
  cage: 3.1,
  toit: 2.9,
};
const WALL_STYLE: Record<string, string> = {
  accueil: 'wall_institutional',
  salle: 'wall_plaster',
  couloir: 'wall_concrete',
  bureau: 'wall_panel',
  repos: 'wall_institutional',
  sanitaires: 'wall_tile',
  surveillance: 'wall_concrete',
  archives: 'wall_concrete',
  technique: 'wall_concrete',
  vestiaire: 'wall_tile',
  palier: 'wall_institutional',
  sous_sol: 'wall_concrete',
  cage: 'wall_concrete',
  toit: 'wall_concrete',
};
const CONCRETE_ROOMS = new Set(['couloir', 'surveillance', 'archives', 'technique', 'sous_sol', 'cage', 'toit']);
const FLOOR_MAT: Record<FloorKind, string> = {
  carpet: 'floor_carpet',
  tile: 'floor_tile',
  concrete: 'floor_concrete',
  wood: 'floor_wood',
};

const WALL_MOUNTED = new Set([
  'whiteboard',
  'clock',
  'exit',
  'photo',
  'window',
  'mirror',
  'pipes',
  'breaker',
  'sink',
  'poster',
  'centralscreen',
  // v4.3 — LE MONDE VIVANT
  'mailbox',
  'elevator',
]);

/** v4.0 — each night gets its own light colour, intensity and decay. */
function nightTint(night: number): { mul: [number, number, number]; intensity: number; flicker: number; window: [number, number, number] } {
  switch (night) {
    case 2:
      return { mul: [0.9, 1.0, 1.12], intensity: 0.97, flicker: 0.05, window: [0.36, 0.54, 0.9] };
    case 3:
      return { mul: [1.03, 1.05, 0.82], intensity: 0.93, flicker: 0.09, window: [0.4, 0.56, 0.74] };
    case 4:
      return { mul: [1.12, 0.93, 0.78], intensity: 0.9, flicker: 0.14, window: [0.44, 0.46, 0.68] };
    case 5:
      return { mul: [0.86, 0.92, 1.16], intensity: 0.83, flicker: 0.18, window: [0.3, 0.44, 0.86] };
    case 6:
      return { mul: [1.2, 0.7, 0.66], intensity: 0.8, flicker: 0.24, window: [0.62, 0.3, 0.34] };
    case 7:
      // Nuit blanche : lumière blanche et froide, sans orage.
      return { mul: [1.06, 1.12, 1.22], intensity: 1.06, flicker: 0.05, window: [0.74, 0.84, 1.0] };
    default:
      return { mul: [1, 1, 1], intensity: 1, flicker: 0, window: [0.32, 0.5, 0.86] };
  }
}

/** Wall dressing added in v4.0: posters and the central dispatch screen. */
function dressingProps(roomId: string): PropDef[] {
  const posters: Record<string, [number, number][]> = {
    accueil: [[9.1, 5.4], [15.2, 5.1], [24.2, 8.4]],
    salle: [[9.4, 4.4], [16.9, 4.3], [23.2, 6.6]],
    couloir: [[5.2, 10.4], [8.4, 10.4], [15.4, 10.4], [22.6, 10.4]],
    bureau: [[16.4, 4.6]],
    repos: [[9.8, 4.5], [14.6, 4.5]],
    sanitaires: [[12.2, 4.4]],
    surveillance: [[20.4, 4.6], [8.6, 4.6]],
    archives: [[8.8, 4.6], [17.2, 4.6]],
    technique: [[12.2, 4.4], [21.2, 4.2]],
    vestiaire: [[7.2, 4.4], [22.8, 4.4]],
    palier: [[17.6, 4.4]],
    sous_sol: [[7.4, 4.6], [15.6, 4.4]],
  };
  const out: PropDef[] = [];
  for (const [x, y] of posters[roomId] ?? []) out.push({ kind: 'poster', x, y });
  if (roomId === 'salle') out.push({ kind: 'centralscreen', x: 12.8, y: 4.5 });
  // v5.1 — ouvertures sur l’extérieur dans les pièces de vie (météo visible).
  const windows: Record<string, [number, number][]> = {
    accueil: [[2.4, 7.2], [23.6, 7.2]],
    salle: [[7.2, 2.0], [24.9, 10.2]],
    repos: [[5.2, 2.0], [24.9, 8.6]],
    couloir: [[8.0, 1.4], [22.8, 1.4]],
    sanitaires: [[1.05, 7.6]],
    surveillance: [[15.0, 2.0]],
  };
  for (const [wx, wy] of windows[roomId] ?? []) out.push({ kind: 'window', x: wx, y: wy });
  return out;
}

function isWallCell(room: RoomDef, x: number, z: number): boolean {
  if (x < 0 || z < 0 || x >= GW || z >= GH) return true;
  return room.grid[z]?.[x] === '#';
}

function rng(seed: number): () => number {
  let s = (seed * 2654435761) | 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function hotspotMountKind(label: string): string | null {
  const l = label.toLowerCase();
  if (l.includes('électrique')) return 'breaker';
  if (l.includes('tableau') || l.includes('consignes')) return 'whiteboard';
  if (l.includes('boîte')) return 'mailbox';
  if (l.includes('ascenseur')) return 'elevator';
  if (l.includes('photo')) return 'photo';
  if (l.includes('miroir')) return 'mirror';
  if (l.includes('robinet')) return 'sink';
  if (l.includes('secours')) return 'exit';
  return null;
}

function dirYaw(dir: Dir): number {
  if (dir === 'down') return 0;
  if (dir === 'up') return Math.PI;
  if (dir === 'right') return Math.PI / 2;
  return -Math.PI / 2;
}

interface MountedProp {
  kind: string;
  sourceX: number;
  sourceZ: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  mountY: number;
}

interface Ctx {
  room: RoomDef;
  night: number;
  H: number;
  sb: MeshBuilder;
  db: MeshBuilder;
  boxes: ColliderBox[];
  circles: ColliderCircle[];
  lights: RoomLightDef[];
  mounted: MountedProp[];
  rand: () => number;
  gore: boolean;
  low: boolean;
  wallMaterial: string;
  bounds: { xMin: number; xMax: number; zMin: number; zMax: number };
}

function addBoxCol(c: Ctx, x: number, z: number, w: number, d: number): void {
  c.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
}

function addCircleCol(c: Ctx, x: number, z: number, r: number): void {
  c.circles.push({ x, z, r });
}

// ── wall helpers ─────────────────────────────────────────────────────────────

interface WallAnchor {
  x: number;
  z: number;
  nx: number;
  nz: number;
  dist: number;
}

function findWallMount(room: RoomDef, x: number, z: number): WallAnchor | null {
  const dirs: [number, number][] = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  let best: WallAnchor | null = null;
  for (const [dx, dz] of dirs) {
    for (let s = 0.1; s <= 9; s += 0.1) {
      const px = x + dx * s;
      const pz = z + dz * s;
      if (!isWallCell(room, Math.floor(px), Math.floor(pz))) continue;
      let wx = x;
      let wz = z;
      if (dz === -1) wz = Math.floor(pz) + 1;
      else if (dz === 1) wz = Math.floor(pz);
      else if (dx === -1) wx = Math.floor(px) + 1;
      else wx = Math.floor(px);
      const nx = -dx;
      const nz = -dz;
      const dist = s;
      if (!best || dist < best.dist) best = { x: dx === 0 ? px : wx, z: dz === 0 ? pz : wz, nx, nz, dist };
      break;
    }
  }
  if (!best) return null;
  // Clamp along the wall to stay inside the room span.
  if (best.nz !== 0) best.x = Math.max(1.3, Math.min(GW - 1.3, x));
  else best.z = Math.max(1.3, Math.min(GH - 1.3, z));
  return best;
}

/** Quad placed on a wall facing `(nx, nz)` with optional in-plane rotation. */
function wallQuad(
  b: MeshBuilder,
  ax: number,
  az: number,
  nx: number,
  nz: number,
  yc: number,
  w: number,
  h: number,
  matName: string,
  opts: DrawOpts & { offset?: number; rot?: number } = {},
): void {
  const off = opts.offset ?? 0.02;
  const cx = ax + nx * off;
  const cz = az + nz * off;
  // right = up × normal = (nz, 0, -nx)
  const rx = nz;
  const rz = -nx;
  const rot = opts.rot ?? 0;
  const cr = Math.cos(rot);
  const sr = Math.sin(rot);
  const corner = (sx: number, sy: number): Vec3 => {
    const lx = (sx * w) / 2;
    const ly = (sy * h) / 2;
    const px = cx + rx * cr * lx - rx * sr * ly;
    const py = yc + sr * lx + cr * ly;
    const pz = cz + rz * cr * lx - rz * sr * ly;
    return [px, py, pz];
  };
  b.quad([corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], matName, { ...opts, normal: [nx, 0, nz] });
}

function yawPoint(cx: number, cz: number, yaw: number, lx: number, lz: number): [number, number] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

function boxYaw(
  b: MeshBuilder,
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  yaw: number,
  matName: string,
  opts: DrawOpts & { aoBottom?: number; aoTop?: number } = {},
): void {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const at = (lx: number, ly: number, lz: number): Vec3 => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const nrm = (lx: number, ly: number, lz: number): Vec3 => [lx * c + lz * s, ly, -lx * s + lz * c];
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const aoBottom = opts.aoBottom ?? 0.76;
  const aoTop = opts.aoTop ?? 1;
  const baseAo = opts.ao;
  const face = (pts: [Vec3, Vec3, Vec3, Vec3], n: Vec3) => {
    // AO gradient from local y.
    const aoFn = (x: number, y: number, z: number): number => {
      const t = Math.min(1, Math.max(0, (y - (cy - hh)) / Math.max(0.0001, h)));
      const a = aoBottom + (aoTop - aoBottom) * t;
      if (typeof baseAo === 'function') return a * baseAo(x, y, z);
      if (typeof baseAo === 'number') return a * baseAo;
      return a;
    };
    b.quad(pts, matName, { ...opts, normal: n, ao: aoFn });
  };
  face([at(-hw, -hh, hd), at(hw, -hh, hd), at(hw, hh, hd), at(-hw, hh, hd)], nrm(0, 0, 1));
  face([at(hw, -hh, -hd), at(-hw, -hh, -hd), at(-hw, hh, -hd), at(hw, hh, -hd)], nrm(0, 0, -1));
  face([at(hw, -hh, hd), at(hw, -hh, -hd), at(hw, hh, -hd), at(hw, hh, hd)], nrm(1, 0, 0));
  face([at(-hw, -hh, -hd), at(-hw, -hh, hd), at(-hw, hh, hd), at(-hw, hh, -hd)], nrm(-1, 0, 0));
  face([at(-hw, hh, hd), at(hw, hh, hd), at(hw, hh, -hd), at(-hw, hh, -hd)], nrm(0, 1, 0));
  face([at(-hw, -hh, -hd), at(hw, -hh, -hd), at(hw, -hh, hd), at(-hw, -hh, hd)], nrm(0, -1, 0));
}

// ── prop building ────────────────────────────────────────────────────────────

interface PropInfo {
  cx: number;
  cz: number;
  solidW: number;
  solidD: number;
}

function propInfo(p: PropDef): PropInfo {
  const solidW = p.solid?.w ?? 0;
  const solidD = p.solid?.h ?? 0;
  return {
    cx: p.x,
    cz: p.solid ? p.y - solidD / 2 : p.y,
    solidW,
    solidD,
  };
}

function drawDesk(c: Ctx, cx: number, cz: number, width: number, bare: boolean): void {
  const b = c.sb;
  const w = Math.max(1.6, width - 0.14);
  const d = 0.8;
  // Top.
  b.box(cx, 0.74, cz, w, 0.05, d, 'wood_light', { tile: 1, vary: true, aoBottom: 0.9 });
  b.box(cx, 0.69, cz, w - 0.1, 0.06, d - 0.1, 'wood_dark', { aoBottom: 0.6 });
  // Pedestals.
  for (const side of [-1, 1]) {
    const px = cx + side * (w / 2 - 0.24);
    b.box(px, 0.37, cz, 0.4, 0.68, d - 0.14, 'wood_dark', { tile: 0.6, aoBottom: 0.55 });
    if (!bare) {
      for (let i = 0; i < 3; i++) {
        const y = 0.17 + i * 0.2;
        b.box(px, y, cz + (d - 0.14) / 2 + 0.008, 0.34, 0.16, 0.02, 'wood_light', { aoBottom: 0.85 });
        b.box(px, y + 0.02, cz + (d - 0.14) / 2 + 0.03, 0.16, 0.02, 0.025, 'metal_steel', { aoBottom: 0.9 });
      }
    }
  }
  // Monitors.
  const monitors = bare ? 1 : 2;
  for (let i = 0; i < monitors; i++) {
    const mxx = cx + (monitors === 1 ? 0 : (i === 0 ? -0.42 : 0.42));
    const mz = cz - 0.12;
    b.box(mxx, 0.79, mz, 0.22, 0.03, 0.16, 'metal_dark', { aoBottom: 0.8 });
    b.box(mxx, 0.9, mz - 0.02, 0.07, 0.2, 0.07, 'metal_dark', { aoBottom: 0.8 });
    b.box(mxx, 1.1, mz, 0.56, 0.38, 0.07, 'metal_dark', { aoBottom: 0.85 });
    // Screen face toward +Z.
    b.quad(
      [
        [mxx - 0.25, 0.93, mz + 0.037],
        [mxx + 0.25, 0.93, mz + 0.037],
        [mxx + 0.25, 1.27, mz + 0.037],
        [mxx - 0.25, 1.27, mz + 0.037],
      ],
      i % 2 === 0 ? 'screen_green' : 'screen_static',
      { emit: 1.15, ao: 1, normal: [0, 0, 1] },
    );
    // Keyboard.
    b.box(mxx, 0.775, mz + 0.3, 0.42, 0.025, 0.14, 'metal_dark', { aoBottom: 0.9 });
  }
  if (!bare) {
    // Phone console.
    b.box(cx + w / 2 - 0.38, 0.79, cz + 0.14, 0.22, 0.055, 0.18, 'metal_dark', { aoBottom: 0.85 });
    b.limb([cx + w / 2 - 0.47, 0.83, cz + 0.1], [cx + w / 2 - 0.29, 0.83, cz + 0.18], 0.025, 0.025, 'metal_dark', { segments: 8, ao: 0.9 });
    // Loose paper and a mug.
    b.box(cx - 0.1, 0.772, cz + 0.26, 0.24, 0.006, 0.33, 'paper', { ao: 1 });
    b.cylinder(cx + 0.42, 0.765, cz + 0.28, 0.045, 0.09, 'plastic_white', { segments: 10, aoBottom: 0.8, aoTop: 0.95 });
  } else {
    b.box(cx + 0.3, 0.772, cz + 0.2, 0.24, 0.006, 0.33, 'paper', { ao: 1 });
  }
  addBoxCol(c, cx, cz, w, d);
}

function drawChair(c: Ctx, cx: number, cz: number, flip: boolean): void {
  const b = c.sb;
  const back = flip ? 0.2 : -0.2;
  // Star base.
  b.cylinder(cx, 0.03, cz, 0.04, 0.36, 'metal_dark', { segments: 8, aoBottom: 0.5, aoTop: 0.8 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    b.limb([cx, 0.06, cz], [cx + Math.cos(a) * 0.28, 0.05, cz + Math.sin(a) * 0.28], 0.03, 0.022, 'metal_dark', { segments: 6, ao: 0.6 });
    b.ellipsoid(cx + Math.cos(a) * 0.28, 0.03, cz + Math.sin(a) * 0.28, 0.035, 0.03, 0.035, 'fabric_dark', { seg: 6, rings: 4, ao: 0.5 });
  }
  b.box(cx, 0.46, cz, 0.47, 0.09, 0.46, 'fabric_blue', { aoBottom: 0.78 });
  b.box(cx, 0.52, cz + back * 0.42, 0.45, 0.5, 0.075, 'fabric_blue', { aoBottom: 0.84, aoTop: 1 });
  b.box(cx, 0.47, cz + back * 0.2, 0.08, 0.26, 0.06, 'metal_dark', { aoBottom: 0.7 });
  for (const side of [-1, 1]) {
    b.box(cx + side * 0.255, 0.61, cz + 0.02, 0.045, 0.035, 0.3, 'metal_dark', { aoBottom: 0.8 });
    b.box(cx + side * 0.255, 0.56, cz + back * 0.16 - 0.1, 0.045, 0.14, 0.04, 'metal_dark', { aoBottom: 0.75 });
  }
  addCircleCol(c, cx, cz, 0.32);
}

function drawPlant(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  b.cylinder(cx, 0, cz, 0.21, 0.42, 'pot', { segments: 14, rTop: 0.25, aoBottom: 0.55, aoTop: 0.9 });
  b.cylinder(cx, 0.42, cz, 0.235, 0.03, 'pot', { segments: 14, aoBottom: 0.9, aoTop: 0.8 });
  // Soil.
  b.cylinder(cx, 0.43, cz, 0.215, 0.015, 'metal_dark', { segments: 12, aoBottom: 0.4, aoTop: 0.5 });
  const r = c.rand;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + r() * 0.8;
    const len = 0.5 + r() * 0.3;
    const tilt = 0.18 + r() * 0.3;
    const base: Vec3 = [cx, 0.44, cz];
    const tip: Vec3 = [cx + Math.cos(a) * tilt * len * 1.6, 0.44 + len * 1.35, cz + Math.sin(a) * tilt * len * 1.6];
    b.limb(base, tip, 0.02, 0.012, 'leaf', { segments: 5, ao: 0.75 });
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + r() * 0.6;
    const elev = 0.45 + r() * 0.8;
    const len = 0.42 + r() * 0.3;
    const wid = 0.2 + r() * 0.12;
    const bx = cx + Math.cos(a) * 0.08;
    const bz = cz + Math.sin(a) * 0.08;
    const by = 0.85 + r() * 0.35;
    const dir: Vec3 = [Math.cos(a) * 0.75, elev * 0.8, Math.sin(a) * 0.75];
    const dl = Math.hypot(dir[0], dir[1], dir[2]);
    const dx = dir[0] / dl;
    const dy = dir[1] / dl;
    const dz = dir[2] / dl;
    // width axis roughly horizontal, perpendicular to dir
    let wx = -dz;
    let wz = dx;
    const wl = Math.hypot(wx, wz) || 1;
    wx /= wl;
    wz /= wl;
    const bend = 0.12;
    const p0: Vec3 = [bx - wx * wid * 0.15, by, bz - wz * wid * 0.15];
    const p1: Vec3 = [bx + wx * wid * 0.55 + dx * len * 0.45, by + dy * len * 0.45, bz + wz * wid * 0.55 + dz * len * 0.45];
    const p2: Vec3 = [bx + dx * len, by + dy * len - bend, bz + dz * len];
    const p3: Vec3 = [bx - wx * wid * 0.55 + dx * len * 0.45, by + dy * len * 0.45, bz - wz * wid * 0.55 + dz * len * 0.45];
    b.quad([p0, p1, p2, p3], 'leaf', { twoSided: true, ao: 0.86 });
  }
  addCircleCol(c, cx, cz, 0.3);
}

function drawVending(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  // Cabinet body on a recessed plinth.
  b.box(cx, 0.96, cz, 1.0, 1.9, 0.82, 'metal_dark', { tile: 0.8, vary: true, aoBottom: 0.55, aoTop: 0.95, bevel: 0.045 });
  b.box(cx, 0.05, cz, 0.92, 0.1, 0.74, 'metal_steel', { aoBottom: 0.35, aoTop: 0.6 });
  // Front glass frame and glowing product display (+Z).
  b.box(cx - 0.09, 1.27, cz + 0.415, 0.76, 1.2, 0.035, 'metal_steel', { aoBottom: 0.72, aoTop: 0.92, bevel: 0.02 });
  b.quad(
    [
      [cx - 0.445, 0.7, cz + 0.436],
      [cx + 0.265, 0.7, cz + 0.436],
      [cx + 0.265, 1.84, cz + 0.436],
      [cx - 0.445, 1.84, cz + 0.436],
    ],
    'vending_front',
    { emit: 0.9, ao: 1, normal: [0, 0, 1] },
  );
  // Control column: coin slot, keypad and status LED.
  b.box(cx + 0.385, 1.25, cz + 0.42, 0.16, 0.92, 0.03, 'panel_grey', { aoBottom: 0.7, aoTop: 0.9, bevel: 0.015 });
  b.box(cx + 0.385, 1.52, cz + 0.44, 0.1, 0.12, 0.02, 'metal_dark', { aoBottom: 0.75, bevel: 0.01 });
  b.quad(
    [
      [cx + 0.345, 1.6, cz + 0.452],
      [cx + 0.415, 1.6, cz + 0.452],
      [cx + 0.415, 1.66, cz + 0.452],
      [cx + 0.345, 1.66, cz + 0.452],
    ],
    'exit_sign',
    { emit: 1.5, ao: 1, normal: [0, 0, 1] },
  );
  for (let r = 0; r < 3; r++) {
    for (let col = 0; col < 2; col++) {
      b.box(cx + 0.34 + col * 0.05, 1.36 - r * 0.055, cz + 0.44, 0.035, 0.032, 0.012, 'plastic_white', { ao: 0.85, bevel: 0.006 });
    }
  }
  // Pickup hatch with flap.
  b.box(cx, 0.42, cz + 0.42, 0.74, 0.3, 0.045, 'metal_steel', { aoBottom: 0.65, aoTop: 0.85, bevel: 0.02 });
  b.box(cx - 0.04, 0.41, cz + 0.448, 0.62, 0.2, 0.02, 'metal_dark', { aoBottom: 0.55, bevel: 0.015 });
  addBoxCol(c, cx, cz, 1.02, 0.86);
}

function drawCabinet(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  b.box(cx, 0.66, cz, 0.78, 1.3, 0.56, 'metal_steel', { tile: 0.9, vary: true, aoBottom: 0.55, aoTop: 0.95 });
  for (let i = 0; i < 3; i++) {
    const y = 0.24 + i * 0.4;
    b.box(cx, y, cz + 0.285, 0.7, 0.34, 0.012, 'metal_steel', { aoBottom: 0.8 });
    b.box(cx, y + 0.07, cz + 0.3, 0.18, 0.025, 0.02, 'metal_dark', { aoBottom: 0.9 });
  }
  b.box(cx, 1.32, cz, 0.8, 0.03, 0.58, 'metal_dark', { aoBottom: 0.8 });
  addBoxCol(c, cx, cz, 0.8, 0.58);
}

function drawShelf(c: Ctx, cx: number, cz: number, width: number): void {
  const b = c.sb;
  const w = Math.max(1.4, width - 0.2);
  const d = 0.48;
  const h = 1.95;
  const r = c.rand;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(cx + sx * (w / 2 - 0.03), h / 2, cz + sz * (d / 2 - 0.03), 0.055, h, 0.055, 'metal_dark', { aoBottom: 0.5, aoTop: 0.95 });
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = 0.16 + i * 0.42;
    b.box(cx, y, cz, w, 0.04, d, 'metal_steel', { tile: 1.2, aoBottom: 0.72 + i * 0.04 });
    if (i === 4) break;
    // Binders and boxes on each shelf, with paper spine labels on the binders.
    let x = cx - w / 2 + 0.14;
    const front = cz + d / 2 - 0.14;
    while (x < cx + w / 2 - 0.2) {
      const bw = 0.065 + r() * 0.15;
      const bh = 0.24 + r() * 0.1;
      const pick = r();
      const matName = pick > 0.72 ? 'cardboard' : pick > 0.46 ? 'fabric_blue' : pick > 0.26 ? 'cloth_dark' : 'paper';
      b.box(x + bw / 2, y + 0.02 + bh / 2, front, bw, bh, 0.23, matName, { aoBottom: 0.6, aoTop: 0.9 });
      if (matName !== 'cardboard') {
        const lw = Math.max(0.03, bw - 0.032);
        const lh = Math.min(0.08, bh * 0.32);
        b.box(x + bw / 2, y + 0.02 + bh * 0.68, front + 0.118, lw, lh, 0.008, 'paper', { ao: 0.6, emit: 0 });
      }
      x += bw + 0.018 + r() * 0.05;
    }
  }
  addBoxCol(c, cx, cz, w, d);
}

function drawSofa(c: Ctx, cx: number, cz: number, bench: boolean): void {
  const b = c.sb;
  if (bench) {
    const w = 2.3;
    const d = 0.5;
    b.box(cx, 0.45, cz, w, 0.09, d, 'wood_dark', { tile: 1, vary: true, aoBottom: 0.82 });
    // Slats.
    for (let i = 0; i < 5; i++) {
      b.box(cx - w / 2 + 0.3 + i * 0.42, 0.39, cz, 0.06, 0.05, d - 0.06, 'metal_dark', { aoBottom: 0.7 });
    }
    for (const sx of [-1, 1]) {
      b.box(cx + sx * (w / 2 - 0.14), 0.22, cz, 0.07, 0.44, d - 0.06, 'metal_dark', { aoBottom: 0.5, aoTop: 0.85 });
      b.box(cx + sx * (w / 2 - 0.14), 0.02, cz, 0.09, 0.04, d, 'metal_dark', { aoBottom: 0.4 });
    }
    addBoxCol(c, cx, cz, w, d);
    return;
  }
  const w = 1.85;
  const d = 0.86;
  b.box(cx, 0.28, cz, w, 0.38, d, 'fabric_sofa', { tile: 0.8, vary: true, aoBottom: 0.5, aoTop: 0.86 });
  b.box(cx, 0.66, cz - d / 2 + 0.14, w, 0.72, 0.24, 'fabric_sofa', { tile: 0.8, vary: true, aoBottom: 0.72, aoTop: 0.98 });
  for (const sx of [-1, 1]) {
    b.box(cx + sx * (w / 2 - 0.1), 0.55, cz + 0.02, 0.2, 0.44, d - 0.08, 'fabric_sofa', { tile: 0.8, aoBottom: 0.66, aoTop: 0.95 });
  }
  for (const sx of [-1, 1]) {
    b.box(cx + sx * 0.42, 0.49, cz + 0.06, 0.76, 0.14, d - 0.36, 'fabric_sofa', { tile: 0.7, vary: true, aoBottom: 0.82, aoTop: 1 });
  }
  addBoxCol(c, cx, cz, w, d);
}

function drawTable(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const w = 1.2;
  const d = 0.7;
  b.box(cx, 0.74, cz, w, 0.05, d, 'wood_light', { tile: 1, aoBottom: 0.9 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(cx + sx * (w / 2 - 0.08), 0.36, cz + sz * (d / 2 - 0.08), 0.05, 0.72, 0.05, 'metal_dark', { aoBottom: 0.48, aoTop: 0.85 });
    }
  }
  // Mugs and the coffee pot.
  b.cylinder(cx - 0.32, 0.765, cz + 0.14, 0.045, 0.09, 'plastic_white', { segments: 10, aoBottom: 0.8 });
  b.cylinder(cx + 0.18, 0.765, cz - 0.1, 0.05, 0.1, 'plastic_white', { segments: 10, aoBottom: 0.8 });
  b.cylinder(cx + 0.38, 0.765, cz + 0.1, 0.07, 0.18, 'glass_window', { segments: 12, aoBottom: 0.7, aoTop: 0.95 });
  b.box(cx - 0.05, 0.768, cz - 0.08, 0.24, 0.006, 0.32, 'paper', { ao: 1 });
  addBoxCol(c, cx, cz, w, d);
}

function drawCoffee(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  b.box(cx, 0.46, cz, 0.58, 0.92, 0.5, 'metal_dark', { tile: 0.6, aoBottom: 0.55, aoTop: 0.92 });
  b.box(cx, 0.94, cz, 0.62, 0.04, 0.54, 'metal_steel', { aoBottom: 0.85 });
  b.box(cx, 1.17, cz - 0.04, 0.38, 0.42, 0.34, 'metal_steel', { aoBottom: 0.82, aoTop: 0.98 });
  b.box(cx - 0.04, 0.99, cz + 0.16, 0.22, 0.05, 0.12, 'metal_dark', { aoBottom: 0.8 });
  b.cylinder(cx - 0.05, 0.965, cz + 0.13, 0.07, 0.13, 'glass_window', { segments: 10, aoBottom: 0.75, aoTop: 0.95 });
  // Indicator LEDs.
  b.quad(
    [
      [cx + 0.08, 1.25, cz + 0.133],
      [cx + 0.14, 1.25, cz + 0.133],
      [cx + 0.14, 1.31, cz + 0.133],
      [cx + 0.08, 1.31, cz + 0.133],
    ],
    'exit_sign',
    { emit: 1.6, ao: 1, normal: [0, 0, 1] },
  );
  addBoxCol(c, cx, cz, 0.62, 0.54);
}

function drawPostit(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  b.box(cx, 0.795, cz, 0.17, 0.012, 0.17, 'paper', { ao: 1, bevel: 0.004 });
  b.box(cx, 0.803, cz - 0.02, 0.11, 0.006, 0.028, 'metal_dark', { ao: 0.6 });
  b.box(cx, 0.806, cz + 0.012, 0.09, 0.005, 0.018, 'metal_dark', { ao: 0.6 });
}

function drawMagnetoscope(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  // Wheeled cart / cabinet.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.cylinder(cx + sx * 0.66, 0.02, cz + sz * 0.28, 0.055, 0.09, 'metal_dark', { segments: 8, aoBottom: 0.4, aoTop: 0.7 });
    }
  }
  b.box(cx, 0.42, cz, 1.6, 0.68, 0.7, 'metal_dark', { tile: 0.7, vary: true, aoBottom: 0.5, aoTop: 0.88, bevel: 0.03 });
  b.box(cx, 0.78, cz, 1.66, 0.06, 0.76, 'metal_steel', { aoBottom: 0.82, aoTop: 0.96 });
  // Deck facing +Z.
  b.box(cx, 0.96, cz + 0.02, 1.44, 0.32, 0.62, 'panel_grey', { aoBottom: 0.68, aoTop: 0.95, bevel: 0.02 });
  // Cassette slot with a tape half engaged.
  b.box(cx - 0.18, 0.96, cz + 0.335, 0.74, 0.13, 0.03, 'metal_dark', { aoBottom: 0.45 });
  b.box(cx - 0.18, 0.96, cz + 0.352, 0.5, 0.06, 0.014, 'plastic_white', { ao: 0.68 });
  // Buttons and green counter.
  for (let i = 0; i < 4; i++) {
    b.box(cx + 0.24 + i * 0.07, 0.9, cz + 0.345, 0.045, 0.028, 0.018, 'metal_dark', { ao: 0.8 });
  }
  b.quad(
    [
      [cx + 0.22, 0.97, cz + 0.365],
      [cx + 0.48, 0.97, cz + 0.365],
      [cx + 0.48, 1.04, cz + 0.365],
      [cx + 0.22, 1.04, cz + 0.365],
    ],
    'screen_green',
    { emit: 1.35, ao: 1, normal: [0, 0, 1] },
  );
  // Red power LED (on, although the mains cable is unplugged).
  b.box(cx + 0.62, 1.06, cz + 0.35, 0.035, 0.035, 0.02, 'exit_sign', { emit: 2.0, ao: 1 });
  // Two tape reels on top.
  for (const [ox, rad] of [
    [-0.38, 0.17],
    [0.38, 0.13],
  ] as [number, number][]) {
    b.cylinder(cx + ox, 1.11, cz - 0.02, rad, 0.07, 'metal_dark', { segments: 16, aoBottom: 0.62, aoTop: 0.92 });
    b.cylinder(cx + ox, 1.18, cz - 0.02, rad * 0.34, 0.025, 'metal_steel', { segments: 12, aoBottom: 0.85, aoTop: 0.95 });
  }
  addBoxCol(c, cx, cz, 1.66, 0.78);
}

function drawLockers(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const w = 1.65;
  b.box(cx, 0.91, cz, w, 1.82, 0.46, 'metal_steel', { tile: 0.8, vary: true, aoBottom: 0.52, aoTop: 0.94 });
  for (let i = 0; i < 3; i++) {
    const dx = cx - w / 2 + (i + 0.5) * (w / 3);
    b.box(dx, 0.91, cz + 0.235, w / 3 - 0.03, 1.72, 0.012, 'metal_steel', { aoBottom: 0.6, aoTop: 0.95 });
    for (let k = 0; k < 4; k++) {
      b.box(dx, 1.55 + k * 0.045, cz + 0.245, w / 3 - 0.2, 0.012, 0.006, 'metal_dark', { ao: 0.6 });
    }
    b.box(dx + w / 6 - 0.1, 0.95, cz + 0.25, 0.03, 0.12, 0.025, 'metal_dark', { ao: 0.85 });
  }
  addBoxCol(c, cx, cz, w, 0.48);
}

function drawWater(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  b.box(cx, 0.48, cz, 0.36, 0.96, 0.36, 'plastic_white', { aoBottom: 0.55, aoTop: 0.92 });
  b.cylinder(cx, 0.96, cz, 0.15, 0.36, 'glass_window', { segments: 14, aoBottom: 0.8, aoTop: 0.95 });
  b.cylinder(cx, 1.32, cz, 0.09, 0.05, 'plastic_white', { segments: 12, aoBottom: 0.85 });
  b.box(cx, 0.68, cz + 0.19, 0.2, 0.06, 0.05, 'metal_dark', { aoBottom: 0.75 });
  b.box(cx - 0.05, 0.6, cz + 0.21, 0.03, 0.08, 0.03, 'fabric_blue', { ao: 0.8 });
  b.box(cx + 0.05, 0.6, cz + 0.21, 0.03, 0.08, 0.03, 'fabric_dark', { ao: 0.8 });
  addCircleCol(c, cx, cz, 0.26);
}

function drawStall(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  // Back and side partitions.
  b.box(cx, 1.02, cz - 0.68, 1.04, 2.04, 0.045, 'door_paint', { tile: 0.8, aoBottom: 0.6, aoTop: 0.95 });
  for (const sx of [-1, 1]) {
    b.box(cx + sx * 0.5, 1.02, cz, 0.045, 2.04, 1.3, 'door_paint', { tile: 0.8, aoBottom: 0.6, aoTop: 0.95 });
  }
  // Open door leaf.
  b.box(cx - 0.26, 1.02, cz + 0.56, 0.04, 2.0, 0.6, 'door_paint', { tile: 0.8, aoBottom: 0.62, aoTop: 0.95 });
  // Toilet: bowl and tank.
  b.box(cx + 0.12, 0.24, cz - 0.42, 0.4, 0.48, 0.18, 'plastic_white', { aoBottom: 0.6, aoTop: 0.9 });
  b.cylinder(cx + 0.12, 0.24, cz - 0.08, 0.2, 0.2, 'plastic_white', { segments: 14, aoBottom: 0.4, aoTop: 0.82 });
  b.box(cx + 0.12, 0.455, cz - 0.08, 0.42, 0.035, 0.5, 'plastic_white', { aoBottom: 0.85 });
  addBoxCol(c, cx, cz, 1.04, 1.34);
}

function drawMonitorBank(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const w = 2.3;
  b.box(cx, 0.72, cz, w, 0.07, 0.7, 'wood_light', { tile: 1, aoBottom: 0.85 });
  for (const sx of [-1, 1]) {
    b.box(cx + sx * (w / 2 - 0.12), 0.36, cz, 0.34, 0.68, 0.56, 'metal_dark', { aoBottom: 0.5, aoTop: 0.85 });
  }
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      const mx = cx - 0.72 + col * 0.72;
      const my = 1.08 + row * 0.46;
      const mz = cz - 0.06;
      b.box(mx, my, mz, 0.6, 0.4, 0.42, 'metal_dark', { aoBottom: 0.78, aoTop: 0.95 });
      b.quad(
        [
          [mx - 0.26, my - 0.16, mz + 0.212],
          [mx + 0.26, my - 0.16, mz + 0.212],
          [mx + 0.26, my + 0.16, mz + 0.212],
          [mx - 0.26, my + 0.16, mz + 0.212],
        ],
        (row + col) % 2 === 0 ? 'screen_green' : 'screen_static',
        { emit: 1.2, ao: 1, normal: [0, 0, 1] },
      );
    }
  }
  b.box(cx, 0.77, cz + 0.2, 0.5, 0.03, 0.15, 'metal_dark', { aoBottom: 0.85 });
  b.box(cx + 0.62, 0.77, cz + 0.2, 0.4, 0.06, 0.22, 'metal_dark', { aoBottom: 0.85 });
  addBoxCol(c, cx, cz, w, 0.72);
}

function drawRack(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const r = c.rand;
  b.box(cx, 0.95, cz, 0.64, 1.9, 0.64, 'metal_dark', { tile: 0.7, vary: true, aoBottom: 0.52, aoTop: 0.95 });
  // Front panel (+Z).
  b.box(cx, 0.95, cz + 0.325, 0.56, 1.76, 0.012, 'metal_dark', { aoBottom: 0.65, aoTop: 0.95 });
  for (let row = 0; row < 10; row++) {
    const y = 0.22 + row * 0.16;
    b.box(cx, y, cz + 0.333, 0.46, 0.09, 0.008, 'metal_dark', { ao: 0.7 });
    for (let k = 0; k < 4; k++) {
      if (r() > 0.45) {
        const lx = cx - 0.18 + k * 0.09;
        b.quad(
          [
            [lx, y - 0.012, cz + 0.34],
            [lx + 0.025, y - 0.012, cz + 0.34],
            [lx + 0.025, y + 0.012, cz + 0.34],
            [lx, y + 0.012, cz + 0.34],
          ],
          'exit_sign',
          { emit: 1.8 + r() * 1.4, ao: 1, normal: [0, 0, 1] },
        );
      }
    }
  }
  addBoxCol(c, cx, cz, 0.66, 0.66);
}

function drawTerminal(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const w = 1.6;
  const d = 0.72;
  b.box(cx, 0.74, cz, w, 0.06, d, 'wood_dark', { tile: 0.9, aoBottom: 0.88 });
  for (const sx of [-1, 1]) {
    b.box(cx + sx * (w / 2 - 0.1), 0.37, cz, 0.06, 0.72, d - 0.08, 'metal_dark', { aoBottom: 0.5, aoTop: 0.85 });
  }
  // CRT monitor.
  const mz = cz - 0.1;
  b.box(cx, 1.04, mz, 0.62, 0.48, 0.5, 'metal_dark', { aoBottom: 0.78, aoTop: 0.95 });
  b.box(cx, 0.79, mz, 0.3, 0.05, 0.28, 'metal_dark', { aoBottom: 0.8 });
  b.quad(
    [
      [cx - 0.25, 0.86, mz + 0.252],
      [cx + 0.25, 0.86, mz + 0.252],
      [cx + 0.25, 1.22, mz + 0.252],
      [cx - 0.25, 1.22, mz + 0.252],
    ],
    'screen_green',
    { emit: 1.35, ao: 1, normal: [0, 0, 1] },
  );
  b.box(cx, 0.78, cz + 0.16, 0.48, 0.03, 0.16, 'metal_dark', { aoBottom: 0.85 });
  b.box(cx - 0.5, 0.775, cz + 0.2, 0.24, 0.006, 0.32, 'paper', { ao: 1 });
  addBoxCol(c, cx, cz, w, d);
}

function drawTrunk(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const w = 2.1;
  const d = 0.64;
  b.box(cx, 0.62, cz, w, 1.24, d, 'metal_dark', { tile: 0.7, vary: true, aoBottom: 0.5, aoTop: 0.94 });
  // Front panels.
  b.box(cx, 0.62, cz + d / 2 + 0.01, w - 0.16, 1.04, 0.02, 'metal_dark', { aoBottom: 0.62, aoTop: 0.95 });
  b.box(cx, 1.16, cz + 0.33, 0.5, 0.12, 0.015, 'panel_grey', { ao: 0.9 });
  // Thick cables spilling from the top into the front.
  for (let i = 0; i < 7; i++) {
    const x0 = cx - 0.8 + i * 0.27;
    b.limb([x0, 1.25, cz - 0.05], [x0 + 0.05, 1.36, cz + 0.1], 0.045, 0.04, i % 3 === 0 ? 'fabric_blue' : 'metal_dark', { segments: 6, ao: 0.82 });
    b.limb([x0 + 0.05, 1.36, cz + 0.1], [x0 - 0.02, 1.02, cz + 0.34], 0.04, 0.035, i % 3 === 0 ? 'fabric_blue' : 'metal_dark', { segments: 6, ao: 0.86 });
  }
  // Line 0 indicator.
  b.quad(
    [
      [cx + 0.92, 1.16, cz + 0.345],
      [cx + 0.98, 1.16, cz + 0.345],
      [cx + 0.98, 1.22, cz + 0.345],
      [cx + 0.92, 1.22, cz + 0.345],
    ],
    'exit_sign',
    { emit: 2.2, ao: 1, normal: [0, 0, 1] },
  );
  b.limb([cx - 0.9, 0.5, cz + 0.34], [cx - 1.05, 0.05, cz + 0.5], 0.03, 0.03, 'metal_dark', { segments: 6, ao: 0.7 });
  b.limb([cx - 0.7, 0.5, cz + 0.34], [cx - 0.82, 0.04, cz + 0.72], 0.03, 0.03, 'metal_dark', { segments: 6, ao: 0.65 });
  addBoxCol(c, cx, cz, w, d);
}

function drawBoxes(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const r = c.rand;
  const n = 3;
  for (let i = 0; i < n; i++) {
    const bw = 0.44 + r() * 0.22;
    const bh = 0.36 + r() * 0.2;
    const bd = 0.4 + r() * 0.16;
    const ox = (r() - 0.5) * 0.5;
    const oz = (r() - 0.5) * 0.4;
    const y = i === 2 ? 0.42 + r() * 0.1 : bh / 2;
    b.box(cx + ox, y, cz + oz, bw, bh, bd, 'cardboard', { tile: 0.7, vary: true, aoBottom: 0.5, aoTop: 0.92 });
  }
  b.box(cx + 0.04, 0.6, cz - 0.02, 0.5, 0.02, 0.05, 'plastic_white', { ao: 0.85 });
  addCircleCol(c, cx, cz, 0.42);
}

function drawCable(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const r = c.rand;
  let px = cx - 0.8;
  let pz = cz + 0.2;
  for (let i = 0; i < 6; i++) {
    const nx = px + 0.28 + r() * 0.14;
    const nz = cz + (r() - 0.5) * 0.7;
    b.limb([px, 0.03, pz], [nx, 0.03, nz], 0.022, 0.022, i % 2 ? 'metal_dark' : 'fabric_dark', { segments: 5, ao: 0.55 });
    px = nx;
    pz = nz;
  }
}

function drawCandle(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const r = c.rand;
  const count = 2 + Math.floor(r() * 2);
  for (let i = 0; i < count; i++) {
    const ox = (r() - 0.5) * 0.28;
    const oz = (r() - 0.5) * 0.28;
    const h = 0.1 + r() * 0.14;
    b.cylinder(cx + ox, 0, cz + oz, 0.028, h, 'plastic_white', { segments: 8, aoBottom: 0.55, aoTop: 0.95 });
    b.ellipsoid(cx + ox, h + 0.045, cz + oz, 0.017, 0.04, 0.017, 'candle_flame', { seg: 6, rings: 4, ao: 1, emit: 2.2 });
  }
  addCircleCol(c, cx, cz, 0.18);
}

function drawPapers(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  const r = c.rand;
  for (let i = 0; i < 8; i++) {
    const px = cx + (r() - 0.5) * 1.6;
    const pz = cz + (r() - 0.5) * 1.2;
    const w = 0.21;
    const h = 0.3;
    const a = r() * Math.PI;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const y = 0.012 + i * 0.0015;
    const cpt = (sx: number, sz: number): Vec3 => [px + (sx * w * ca - sz * h * sa) / 2, y, pz + (sx * w * sa + sz * h * ca) / 2];
    b.quad([cpt(-1, 1), cpt(1, 1), cpt(1, -1), cpt(-1, -1)], 'paper', { normal: [0, 1, 0], ao: 0.86 });
  }
}

function drawCorpse(c: Ctx, cx: number, cz: number): void {
  const b = c.sb;
  // A shape under a dark cover.
  b.ellipsoid(cx, 0.17, cz + 0.1, 0.85, 0.2, 0.38, 'fabric_dark', { seg: 14, rings: 7, ao: 0.7 });
  b.ellipsoid(cx - 0.62, 0.28, cz, 0.2, 0.16, 0.2, 'fabric_dark', { seg: 12, rings: 6, ao: 0.8 });
  b.ellipsoid(cx - 0.95, 0.1, cz + 0.22, 0.07, 0.06, 0.09, 'skin', { seg: 8, rings: 5, ao: 0.75 });
  b.limb([cx + 0.6, 0.1, cz - 0.2], [cx + 1.05, 0.05, cz - 0.42], 0.07, 0.05, 'skin', { segments: 8, ao: 0.7 });
}

function drawDoor(c: Ctx, x: number, z: number, nx: number, nz: number, label: string, sealed: boolean): void {
  const b = c.sb;
  const off = 0.03;
  const cx = x + nx * off;
  const cz = z + nz * off;
  const yaw = Math.atan2(nx, nz);
  // Frame.
  const frameMat = 'wood_dark';
  for (const side of [-1, 1]) {
    const [fx, fz] = yawPoint(cx, cz, yaw, side * 0.55, 0.02);
    boxYaw(b, fx, 1.08, fz, 0.1, 2.16, 0.1, yaw, frameMat, { aoBottom: 0.55, aoTop: 0.9 });
  }
  const [lx, lz] = yawPoint(cx, cz, yaw, 0, 0.02);
  boxYaw(b, lx, 2.16, lz, 1.2, 0.11, 0.11, yaw, frameMat, { aoBottom: 0.8, aoTop: 0.95 });
  // Leaf.
  boxYaw(b, cx, 1.05, cz, 0.96, 2.06, 0.055, yaw, 'door_paint', { tile: 0.9, aoBottom: 0.55, aoTop: 0.95 });
  // Recessed panels.
  for (const py of [0.58, 1.5]) {
    const [px, pz] = yawPoint(cx, cz, yaw, 0, 0.03);
    boxYaw(b, px, py, pz, 0.68, py < 1 ? 0.72 : 0.86, 0.02, yaw, 'door_paint', { aoBottom: 0.8, aoTop: 0.98 });
  }
  // Kick plate and handle.
  {
    const [kx, kz] = yawPoint(cx, cz, yaw, 0, 0.04);
    boxYaw(b, kx, 0.2, kz, 0.88, 0.2, 0.015, yaw, 'metal_steel', { aoBottom: 0.7, aoTop: 0.9 });
    const [hx, hz] = yawPoint(cx, cz, yaw, 0.34, 0.06);
    boxYaw(b, hx, 1.02, hz, 0.14, 0.035, 0.05, yaw, 'metal_steel', { aoBottom: 0.9 });
    const [h2x, h2z] = yawPoint(cx, cz, yaw, 0.34, 0.045);
    boxYaw(b, h2x, 0.97, h2z, 0.05, 0.05, 0.04, yaw, 'metal_dark', { aoBottom: 0.85 });
  }
  if (sealed) {
    // Steel bar and padlock.
    const [bx, bz] = yawPoint(cx, cz, yaw, 0, 0.05);
    boxYaw(b, bx, 1.16, bz, 1.0, 0.09, 0.04, yaw, 'metal_dark', { aoBottom: 0.8 });
    const [pdx, pdz] = yawPoint(cx, cz, yaw, 0.2, 0.09);
    boxYaw(b, pdx, 1.08, pdz, 0.14, 0.17, 0.05, yaw, 'metal_steel', { aoBottom: 0.8 });
  } else {
    // Small green access LED near the frame.
    const [ex, ez] = yawPoint(x, z, yaw, 0.5, 0.06);
    wallQuad(c.sb, ex, ez, nx, nz, 1.32, 0.06, 0.06, 'exit_sign', { emit: 2.0, offset: 0.001 });
  }
  // Door plate with the destination.
  wallQuad(b, x, z, nx, nz, 2.36, 0.9, 0.14, 'sign_sheet', { uvSub: signRowUV(label), emit: 0.3, offset: 0.085 });
}

// ── room assembly ────────────────────────────────────────────────────────────

export function buildRoom(room: RoomDef, state: GameState, night: number): BuiltRoom {
  const H = WALL_HEIGHTS[room.id] ?? 3;
  const low = state.flags.quality === 'low';
  const gore = !document.body.classList.contains('gore-off');
  const sb = new MeshBuilder();
  const db = new MeshBuilder();
  const roomRand = rng(room.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 7) + night * 31);

  // Bounds of the walkable interior.
  let xMin = GW;
  let xMax = 0;
  let zMin = GH;
  let zMax = 0;
  let cxSum = 0;
  let czSum = 0;
  let cCount = 0;
  const wallGrid: boolean[][] = [];
  for (let z = 0; z < GH; z++) {
    const row: boolean[] = [];
    for (let x = 0; x < GW; x++) {
      const wall = isWallCell(room, x, z);
      row.push(wall);
      if (!wall) {
        xMin = Math.min(xMin, x);
        xMax = Math.max(xMax, x + 1);
        zMin = Math.min(zMin, z);
        zMax = Math.max(zMax, z + 1);
        cxSum += x + 0.5;
        czSum += z + 0.5;
        cCount++;
      }
    }
    wallGrid.push(row);
  }
  const bounds = { xMin, xMax, zMin, zMax };
  const centroid = { x: cxSum / Math.max(1, cCount), z: czSum / Math.max(1, cCount) };

  const wallMaterial = night >= 5 && !CONCRETE_ROOMS.has(room.id) ? 'wall_old' : WALL_STYLE[room.id] ?? 'wall_plaster';
  const ceilingMat = CONCRETE_ROOMS.has(room.id) ? 'ceiling_concrete' : 'ceiling_acoustic';
  const baseboardMat = room.floor === 'carpet' || room.floor === 'wood' ? 'wood_dark' : 'metal_dark';

  // Extra clutter added late in the week (same rules as the 2D scene).
  const extraProps: PropDef[] = [];
  if (night >= 5) {
    if (room.id === 'salle') {
      extraProps.push({ kind: 'boxes', x: 13, y: 9.6 });
      extraProps.push({ kind: 'chair', x: 20, y: 10.2 });
    }
    if (room.id === 'couloir') {
      extraProps.push({ kind: 'boxes', x: 9.4, y: 9.8 });
      extraProps.push({ kind: 'papers2', x: 12, y: 7.6 });
    }
    if (room.id === 'bureau') extraProps.push({ kind: 'papers2', x: 14, y: 7.2 });
    if (room.id === 'repos') extraProps.push({ kind: 'papers2', x: 10, y: 9.6 });
  }
  // v4.0 — wall dressing (posters, dispatch screen, windows) and decay over the week.
  extraProps.push(...dressingProps(room.id));
  const decay: Record<number, Partial<Record<string, string[]>>> = {
    2: { salle: ['papers2', 'cable'], couloir: ['papers2'], accueil: ['papers2'], repos: ['papers2'] },
    3: { salle: ['papers2', 'cable'], couloir: ['papers2', 'papers2'], bureau: ['papers2'], surveillance: ['papers2', 'cable'], archives: ['papers2'] },
    4: { salle: ['papers2', 'cable'], couloir: ['papers2', 'cable', 'papers2'], repos: ['papers2', 'cable'], sanitaires: ['papers2'], archives: ['papers2', 'cable'] },
    5: { salle: ['papers2', 'cable'], couloir: ['papers2', 'papers2', 'cable'], accueil: ['papers2', 'cable'], surveillance: ['papers2'], technique: ['papers2'] },
    6: { salle: ['papers2', 'cable', 'cable'], couloir: ['papers2', 'papers2', 'cable'], accueil: ['papers2', 'cable', 'papers2'], repos: ['papers2', 'papers2'], archives: ['papers2', 'cable'] },
  };
  const spread = (roomId: string): [number, number][] => {
    const spots: Record<string, [number, number][]> = {
      salle: [[11.6, 8.6], [15.2, 9.8], [7.4, 6.6], [19.2, 10.6], [13.2, 6.4]],
      couloir: [[7.4, 8.2], [10.6, 6.2], [15.8, 8.8], [21.4, 6.4], [18.2, 7.2]],
      accueil: [[10.4, 8.2], [15.2, 9.2], [18.6, 7.4], [7.6, 10.2]],
      repos: [[12.6, 6.4], [16.2, 8.2], [8.2, 7.2]],
      bureau: [[13.6, 9.2], [9.2, 8.4], [15.6, 6.8]],
      sanitaires: [[11.6, 9.2], [16.4, 9.6]],
      surveillance: [[10.2, 8.6], [15.6, 6.8], [7.2, 9.2]],
      archives: [[9.2, 8.4], [16.6, 8.8], [12.2, 10.4]],
      technique: [[11.4, 9.2], [19.4, 8.8], [15.6, 10.2]],
    };
    return spots[roomId] ?? [[9, 9], [16, 9]];
  };
  for (let n = 2; n <= night; n++) {
    const list = decay[n]?.[room.id];
    if (!list) continue;
    const k = n === night ? 1 : 0.4;
    list.forEach((kind, i) => {
      if (k < 1 && i % 2 === 1) return;
      const base = spread(room.id);
      const spot = base[(i + night + room.id.length) % base.length];
      const jx = ((i * 37 + n * 17) % 11) * 0.07 - 0.35;
      const jz = ((i * 53 + n * 29) % 13) * 0.06 - 0.36;
      extraProps.push({ kind, x: spot[0] + jx, y: spot[1] + jz });
    });
  }
  if (night >= 6 && room.id === 'salle') {
    extraProps.push({ kind: 'candle', x: 5.6, y: 8.4 });
    extraProps.push({ kind: 'papers2', x: 9, y: 10.4 });
  }
  // v4.3 — the post-it that was not there before (ambient event or after load).
  if (room.id === 'salle' && state.flags.ambient_postit && !state.flags['taken:postit_poste']) {
    extraProps.push({ kind: 'postit', x: 5.7, y: 8.6 });
  }
  const allProps = [...room.props, ...extraProps];

  // v4.4 — signe laissé par la silhouette dans cette pièce (nuit en cours uniquement).
  const signRaw = state.flags[`presence_sign:${room.id}`];
  const signNight = state.flags[`presence_sign_night:${room.id}`];
  const activeSign =
    typeof signRaw === 'string' && (signNight === undefined || Number(signNight) === night) ? signRaw : null;

  // ── lights (must exist before geometry: lamp panels reference their index) ──
  const tint = nightTint(night);
  const roomLightCount = room.lights.length;
  const lights: RoomLightDef[] = [];
  for (let li = 0; li < room.lights.length; li++) {
    const l = room.lights[li];
    const warm = !!l.warm;
    const red = !!l.red;
    const base = red ? [1.0, 0.2, 0.11] : warm ? [1.0, 0.73, 0.45] : [0.78, 0.9, 1.0];
    const k = red ? 1.35 : warm ? 1.7 : 1.95;
    let flick = (l.flicker ?? 0) + tint.flicker;
    let dim = tint.intensity;
    // Lamps die one after the other as the week goes on.
    if (night >= 5 && roomLightCount >= 3 && li === 1) {
      dim *= 0.1;
      flick = Math.max(flick, 0.92);
    }
    if (night >= 6 && roomLightCount >= 3 && li === roomLightCount - 2) {
      dim *= 0.08;
      flick = Math.max(flick, 0.95);
    }
    // v4.4 — signe « lumière éteinte » : les plafonniers se retirent.
    if (activeSign === 'light') {
      dim *= 0.35;
      flick = Math.max(flick, 0.62);
    }
    lights.push({
      x: l.x,
      y: H - 0.22,
      z: l.y,
      r: base[0] * k * tint.mul[0] * dim,
      g: base[1] * k * tint.mul[1] * dim,
      b: base[2] * k * tint.mul[2] * dim,
      range: l.r * 0.105 + 1.7,
      flicker: Math.min(0.95, flick),
      phase: l.x * 1.7 + l.y * 2.3,
      lamp: true,
    });
  }
  const lampCount = lights.length;

  // Small practical lights from screens, windows, lamps and candles.
  const addExtraLight = (ld: Omit<RoomLightDef, 'lamp'>) => {
    if (lights.length < 22) lights.push({ ...ld, lamp: false });
  };
  if (room.id === 'salle') {
    for (const p of room.props) {
      if (p.kind === 'desk') {
        addExtraLight({ x: p.x, y: 1.2, z: p.y - 0.45, r: 0.32, g: 0.6, b: 0.55, range: 2.3, flicker: 0.03, phase: p.x * 2.1 });
      }
    }
    // Warm desk lamp on poste 04.
    addExtraLight({ x: 3.7, y: 1.08, z: 9.3, r: 0.95, g: 0.6, b: 0.32, range: 3.4, flicker: 0.05, phase: 4.2 });
  }
  if (room.id === 'surveillance') {
    const mb = room.props.find((p) => p.kind === 'monitorBank');
    if (mb) addExtraLight({ x: mb.x, y: 1.3, z: mb.y - 0.25, r: 0.28, g: 0.55, b: 0.5, range: 2.6, flicker: 0.04, phase: 3.3 });
  }
  if (room.id === 'archives') {
    const tm = room.props.find((p) => p.kind === 'terminal');
    if (tm) addExtraLight({ x: tm.x, y: 1.15, z: tm.y + 0.1, r: 0.25, g: 0.52, b: 0.46, range: 2.2, flicker: 0.03, phase: 1.7 });
  }
  for (const p of allProps) {
    if (p.kind === 'candle') {
      addExtraLight({ x: p.x, y: 0.32, z: p.y, r: 1.0, g: 0.56, b: 0.24, range: 2.5, flicker: 0.35, phase: p.x * 3.1 + p.y });
    }
  }

  const ctx: Ctx = {
    room,
    night,
    H,
    sb,
    db,
    boxes: [],
    circles: [],
    lights,
    mounted: [],
    rand: roomRand,
    gore,
    low,
    wallMaterial,
    bounds,
  };

  // ── floor, ceiling, walls ────────────────────────────────────────────────
  const floorMat = room.id === 'sanitaires' ? 'floor_tile_white' : FLOOR_MAT[room.floor];
  const cornerAO = (px: number, pz: number, walkableOnly: boolean): number => {
    const tx = Math.floor(px - 0.001);
    const tz = Math.floor(pz - 0.001);
    let open = 0;
    for (let dz = 0; dz <= 1; dz++) {
      for (let dx = 0; dx <= 1; dx++) {
        const x = tx + dx;
        const z = tz + dz;
        if (!isWallCell(room, x, z)) open++;
      }
    }
    if (open === 4) return 1;
    return walkableOnly ? 0.7 + open * 0.07 : 0.66 + open * 0.07;
  };
  const wallAO = (y: number): number => {
    const t = Math.min(1, y / 0.55);
    const base = 0.62 + 0.36 * t;
    const top = y > H - 0.28 ? 0.86 : 1;
    return base * top;
  };
  for (let z = 0; z < GH; z++) {
    for (let x = 0; x < GW; x++) {
      if (wallGrid[z][x]) continue;
      const qx = (x & 1) * 0.5;
      const qz = (z & 1) * 0.5;
      const uvSub: [number, number, number, number] = [qx, qz, qx + 0.5, qz + 0.5];
      // Floor.
      sb.quad(
        [
          [x, 0, z + 1],
          [x + 1, 0, z + 1],
          [x + 1, 0, z],
          [x, 0, z],
        ],
        floorMat,
        {
          uvSub,
          normal: [0, 1, 0],
          ao: (px, _py, pz) => cornerAO(px, pz, true),
        },
      );
      // Ceiling.
      sb.quad(
        [
          [x, H, z],
          [x + 1, H, z],
          [x + 1, H, z + 1],
          [x, H, z + 1],
        ],
        ceilingMat,
        {
          uvSub,
          normal: [0, -1, 0],
          ao: (px, _py, pz) => cornerAO(px, pz, false) * 0.94,
        },
      );
      // Walls on boundaries.
      const faces: { ox: number; oz: number; pts: [Vec3, Vec3, Vec3, Vec3]; n: Vec3; uo: number }[] = [];
      if (isWallCell(room, x, z - 1)) {
        faces.push({
          ox: 0,
          oz: -1,
          pts: [
            [x, 0, z],
            [x + 1, 0, z],
            [x + 1, H, z],
            [x, H, z],
          ],
          n: [0, 0, 1],
          uo: (x & 1) * 0.5,
        });
      }
      if (isWallCell(room, x, z + 1)) {
        faces.push({
          ox: 0,
          oz: 1,
          pts: [
            [x + 1, 0, z + 1],
            [x, 0, z + 1],
            [x, H, z + 1],
            [x + 1, H, z + 1],
          ],
          n: [0, 0, -1],
          uo: (x & 1) * 0.5,
        });
      }
      if (isWallCell(room, x - 1, z)) {
        faces.push({
          ox: -1,
          oz: 0,
          pts: [
            [x, 0, z + 1],
            [x, 0, z],
            [x, H, z],
            [x, H, z + 1],
          ],
          n: [1, 0, 0],
          uo: (z & 1) * 0.5,
        });
      }
      if (isWallCell(room, x + 1, z)) {
        faces.push({
          ox: 1,
          oz: 0,
          pts: [
            [x + 1, 0, z],
            [x + 1, 0, z + 1],
            [x + 1, H, z + 1],
            [x + 1, H, z],
          ],
          n: [-1, 0, 0],
          uo: (z & 1) * 0.5,
        });
      }
      for (const f of faces) {
        sb.quad(f.pts, wallMaterial, {
          normal: f.n,
          uvSub: [f.uo, 0, f.uo + 0.5, 1],
          ao: (_px, py) => wallAO(py),
        });
        // Baseboard.
        const b0 = 0.12;
        const off = 0.018;
        const [nx, ny, nz] = f.n;
        void ny;
        const pts = f.pts.map((p) => [p[0] + nx * off, p[1] === 0 ? 0 : b0, p[2] + nz * off] as Vec3) as [Vec3, Vec3, Vec3, Vec3];
        sb.quad([pts[0], pts[1], pts[2], pts[3]], baseboardMat, { normal: f.n, ao: 0.58, tile: 0 });
      }
    }
  }

  const warmSignCold = activeSign === 'cold';
  if (warmSignCold) {
    // v4.4 — signe « froid de cave » : une source bleue glacée dans la pièce.
    addExtraLight({
      x: (bounds.xMin + bounds.xMax) / 2,
      y: 1.7,
      z: bounds.zMin + 0.7,
      r: 0.3,
      g: 0.52,
      b: 0.95,
      range: 6.2,
      flicker: 0.14,
      phase: 2.7,
    });
  }

  // ── ceiling lamp fixtures ────────────────────────────────────────────────
  const industrial = CONCRETE_ROOMS.has(room.id);
  const neonTubes = room.id === 'couloir';
  for (let i = 0; i < lampCount; i++) {
    const l = room.lights[i];
    const fx = l.x;
    const fz = l.y;
    const emit = -(i + 1);
    if (neonTubes) {
      // v4.0 — corridor neon tubes: steel tray, two glowing tubes, end caps.
      sb.box(fx, H - 0.045, fz, 1.42, 0.06, 0.26, 'metal_dark', { ao: 0.82, bevel: 0.012 });
      sb.box(fx, H - 0.08, fz, 1.24, 0.02, 0.17, 'metal_steel', { ao: 0.7, bevel: 0.004 });
      for (const oz of [-0.066, 0.066]) {
        sb.limb([fx - 0.58, H - 0.105, fz + oz], [fx + 0.58, H - 0.105, fz + oz], 0.029, 0.029, 'lamp_tube', { segments: 10, emit, ao: 1 });
      }
      for (const ox of [-0.63, 0.63]) {
        sb.box(fx + ox, H - 0.085, fz, 0.05, 0.1, 0.28, 'metal_dark', { aoBottom: 0.72, aoTop: 0.9 });
      }
    } else if (industrial) {
      // Hanging workshop fixture: ceiling rose, rod, enamel shade, bulb.
      sb.cylinder(fx, H - 0.035, fz, 0.075, 0.035, 'metal_dark', { segments: 14, aoBottom: 0.7, aoTop: 0.9 });
      sb.limb([fx, H - 0.03, fz], [fx, H - 0.46, fz], 0.013, 0.013, 'metal_dark', { segments: 8, ao: 0.8 });
      sb.cylinder(fx, H - 0.63, fz, 0.29, 0.18, 'metal_dark', { segments: 24, rTop: 0.06, top: false, bottom: false, aoBottom: 0.95, aoTop: 0.8 });
      // Inner reflector + glowing diffuser and bulb.
      sb.cylinder(fx, H - 0.625, fz, 0.275, 0.02, 'metal_steel', { segments: 24, top: true, aoBottom: 0.8, aoTop: 1 });
      sb.quad(
        [
          [fx - 0.24, H - 0.607, fz - 0.24],
          [fx + 0.24, H - 0.607, fz - 0.24],
          [fx + 0.24, H - 0.607, fz + 0.24],
          [fx - 0.24, H - 0.607, fz + 0.24],
        ],
        'lamp_diffuser',
        { normal: [0, -1, 0], emit, ao: 1 },
      );
      sb.ellipsoid(fx, H - 0.675, fz, 0.06, 0.075, 0.06, 'lamp_diffuser', { seg: 12, rings: 8, emit, ao: 1 });
    } else if (room.id === 'salle' && l.warm) {
      // v4.0 — warm pendant lamps above the desks and poste 04.
      sb.cylinder(fx, H - 0.03, fz, 0.065, 0.03, 'metal_dark', { segments: 12, aoBottom: 0.7, aoTop: 0.9 });
      sb.limb([fx, H - 0.025, fz], [fx, H - 0.58, fz], 0.012, 0.012, 'metal_dark', { segments: 8, ao: 0.8 });
      sb.cylinder(fx, H - 0.74, fz, 0.25, 0.17, 'metal_dark', { segments: 22, rTop: 0.055, top: false, bottom: false, aoBottom: 0.95, aoTop: 0.8 });
      sb.cylinder(fx, H - 0.735, fz, 0.235, 0.02, 'gold', { segments: 22, top: true, aoBottom: 0.75, aoTop: 1 });
      sb.quad(
        [
          [fx - 0.2, H - 0.72, fz - 0.2],
          [fx + 0.2, H - 0.72, fz - 0.2],
          [fx + 0.2, H - 0.72, fz + 0.2],
          [fx - 0.2, H - 0.72, fz + 0.2],
        ],
        'lamp_diffuser',
        { normal: [0, -1, 0], emit, ao: 1 },
      );
      sb.ellipsoid(fx, H - 0.775, fz, 0.055, 0.07, 0.055, 'lamp_diffuser', { seg: 12, rings: 8, emit, ao: 1 });
    } else {
      // Recessed troffer: steel bezel, prismatic diffuser and louver bars.
      sb.box(fx, H - 0.022, fz, 0.98, 0.044, 0.64, 'metal_steel', { ao: 0.82, bottom: false, bevel: 0.012 });
      sb.quad(
        [
          [fx - 0.42, H - 0.05, fz - 0.25],
          [fx + 0.42, H - 0.05, fz - 0.25],
          [fx + 0.42, H - 0.05, fz + 0.25],
          [fx - 0.42, H - 0.05, fz + 0.25],
        ],
        'lamp_diffuser',
        { normal: [0, -1, 0], emit, ao: 1, uv: [[0, 0], [3, 0], [3, 1], [0, 1]] },
      );
      for (const oz of [-0.085, 0.085]) {
        sb.box(fx, H - 0.06, fz + oz, 0.86, 0.016, 0.022, 'metal_steel', { ao: 0.78, bevel: 0.005 });
      }
      sb.box(fx, H - 0.06, fz, 0.022, 0.016, 0.5, 'metal_steel', { ao: 0.78, bevel: 0.005 });
    }
  }

  // ── props ────────────────────────────────────────────────────────────────
  const wallMountProp = (p: PropDef, srcZ = p.y): { a: WallAnchor; y: number; size: [number, number] } | null => {
    const a = findWallMount(room, p.x, srcZ);
    if (!a) return null;
    const sizes: Record<string, [number, number, number]> = {
      whiteboard: [1.8, 1.0, 1.62],
      clock: [0.42, 0.42, 2.32],
      exit: [0.62, 0.26, 2.36],
      photo: [0.44, 0.36, 1.62],
      window: [1.5, 1.1, 1.6],
      mirror: [0.78, 0.98, 1.58],
      breaker: [0.56, 0.76, 1.45],
      pipes: [2.6, 0.3, H - 0.38],
      sink: [0.68, 0.52, 0.86],
      poster: [0.68, 0.92, 1.62],
      centralscreen: [2.3, 1.02, 1.78],
      mailbox: [1.3, 0.78, 1.42],
      elevator: [1.7, 2.1, 1.18],
    };
    const s = sizes[p.kind] ?? [0.6, 0.4, 1.5];
    return { a, y: s[2], size: [s[0], s[1]] };
  };

  const drawWallProp = (p: PropDef, idx: number): void => {
    const mount = wallMountProp(p);
    if (!mount) return;
    const { a, y, size } = mount;
    const [w, h] = size;
    ctx.mounted.push({ kind: p.kind, sourceX: p.x, sourceZ: p.y, x: a.x, z: a.z, nx: a.nx, nz: a.nz, mountY: y });
    switch (p.kind) {
      case 'whiteboard': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.09, h + 0.09, 'metal_steel', { offset: 0.022, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'whiteboard', { offset: 0.03, ao: 1 });
        // Marker tray.
        const tx = a.x + a.nx * 0.07;
        const tz = a.z + a.nz * 0.07;
        const alongX = a.nz !== 0;
        if (alongX) {
          sb.box(a.x + a.nx * 0.06, y - h / 2 - 0.04, a.z, w, 0.035, 0.09, 'metal_steel', { aoBottom: 0.8 });
          void tx;
          void tz;
        } else {
          sb.box(a.x + a.nx * 0.06, y - h / 2 - 0.04, a.z, 0.09, 0.035, w, 'metal_steel', { aoBottom: 0.8 });
        }
        break;
      }
      case 'clock': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.07, h + 0.07, 'metal_dark', { offset: 0.025, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'clock_face', { offset: 0.032 });
        break;
      }
      case 'exit': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.06, h + 0.06, 'metal_dark', { offset: 0.025, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'exit_sign', { offset: 0.032 });
        break;
      }
      case 'photo': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.06, h + 0.06, 'wood_dark', { offset: 0.025, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'photo', { offset: 0.032 });
        break;
      }
      case 'window': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.12, h + 0.12, 'metal_dark', { offset: 0.022, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'glass_window', { offset: 0.03, emit: 0.62 });
        // Cross bars.
        const alongX = a.nz !== 0;
        const barMat = 'wood_dark';
        if (alongX) {
          sb.box(a.x, y, a.z + a.nz * 0.04, 0.05, h, 0.045, barMat, { aoBottom: 0.7, aoTop: 0.9 });
          sb.box(a.x, y, a.z + a.nz * 0.04, w, 0.05, 0.045, barMat, { aoBottom: 0.7, aoTop: 0.9 });
        } else {
          sb.box(a.x + a.nx * 0.04, y, a.z, 0.045, h, 0.05, barMat, { aoBottom: 0.7, aoTop: 0.9 });
          sb.box(a.x + a.nx * 0.04, y, a.z, 0.045, 0.05, w, barMat, { aoBottom: 0.7, aoTop: 0.9 });
        }
        // Deep sill.
        if (alongX) sb.box(a.x, y - h / 2 - 0.04, a.z + a.nz * 0.07, w + 0.16, 0.05, 0.14, 'wood_dark', { aoBottom: 0.75 });
        else sb.box(a.x + a.nx * 0.07, y - h / 2 - 0.04, a.z, 0.14, 0.05, w + 0.16, 'wood_dark', { aoBottom: 0.75 });
        // v5.1 — la lumière de la fenêtre suit la météo : pluie froide, éclairs
        // d’orage, neige bleutée plus douce.
        const wn = weatherForNight(night);
        const snow = wn === 3 || wn === 4;
        const wm = wn === 4 ? 1.36 : wn === 3 ? 1.22 : wn === 2 ? 0.92 : 1.0;
        addExtraLight({
          x: a.x + a.nx * 0.62,
          y,
          z: a.z + a.nz * 0.62,
          r: tint.window[0] * 1.15 * wm * (snow ? 1.06 : 1),
          g: tint.window[1] * 1.15 * wm * (snow ? 1.12 : 1),
          b: tint.window[2] * 1.15 * wm * (snow ? 1.2 : 1),
          range: wn === 4 ? 6.4 : snow ? 5.8 : 5.2,
          flicker: wn === 2 ? 0.24 : snow ? 0.03 : 0.09,
          phase: a.x * 2.9 + a.z * 1.7,
        });
        break;
      }
      case 'poster': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.035, h + 0.035, 'paper', { offset: 0.024, ao: 0.82 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, idx % 2 === 0 ? 'poster_911' : 'poster_notice', { offset: 0.031, ao: 0.94 });
        break;
      }
      case 'centralscreen': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.08, h + 0.08, 'metal_dark', { offset: 0.024, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'screen_central', { offset: 0.034, emit: 1.05, ao: 1 });
        // Small status LEDs under the screen.
        const tx = a.nz;
        const tz = -a.nx;
        for (let li = 0; li < 4; li++) {
          const off = -0.6 + li * 0.13;
          sb.box(a.x + tx * off + a.nx * 0.045, y - h / 2 - 0.05, a.z + tz * off + a.nz * 0.045, 0.035, 0.022, 0.035, li === 2 ? 'exit_sign' : 'marker_amber', { ao: 0.9, emit: li === 2 ? 1.1 : 0.6 });
        }
        addExtraLight({
          x: a.x + a.nx * 0.55,
          y: y - 0.1,
          z: a.z + a.nz * 0.55,
          r: 0.24,
          g: 0.52,
          b: 0.66,
          range: 4.6,
          flicker: 0.05,
          phase: 2.4,
        });
        break;
      }
      case 'mirror': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.07, h + 0.07, 'metal_dark', { offset: 0.025, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'mirror', { offset: 0.032 });
        break;
      }
      case 'mailbox': {
        // v4.3 — internal mailbox: wooden frame with a 4 × 3 grid of named cubbies.
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.08, h + 0.08, 'wood_dark', { offset: 0.024, ao: 0.86 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'panel_grey', { offset: 0.034, ao: 0.92 });
        const alongX = a.nz !== 0;
        const tx = a.nz;
        const tz = -a.nx;
        const colW = w / 4;
        const rowH = h / 3;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 4; c++) {
            const off = -w / 2 + (c + 0.5) * colW;
            const cy = y + h / 2 - (r + 0.5) * rowH;
            const px = a.x + tx * off + a.nx * 0.062;
            const pz = a.z + tz * off + a.nz * 0.062;
            const open = r === 0 && c === 0;
            if (alongX) {
              sb.box(px, cy, pz, colW - 0.045, rowH - 0.045, 0.03, open ? 'metal_dark' : 'metal_steel', { aoBottom: 0.58, aoTop: 0.9, bevel: 0.006 });
              sb.box(px, cy + rowH * 0.26, pz + a.nz * 0.02, colW * 0.5, 0.04, 0.012, 'paper', { ao: 0.88 });
            } else {
              sb.box(px, cy, pz, 0.03, rowH - 0.045, colW - 0.045, open ? 'metal_dark' : 'metal_steel', { aoBottom: 0.58, aoTop: 0.9, bevel: 0.006 });
              sb.box(px + a.nx * 0.02, cy + rowH * 0.26, pz, 0.012, 0.04, colW * 0.5, 'paper', { ao: 0.88 });
            }
          }
        }
        // One envelope peeks out of cubby 04 (top-left).
        const envX = a.x - tx * (w / 2 - colW * 0.5) + a.nx * 0.085;
        const envZ = a.z - tz * (w / 2 - colW * 0.5) + a.nz * 0.085;
        if (alongX) sb.box(envX, y + h / 2 - rowH * 0.5, envZ, colW * 0.62, rowH * 0.32, 0.016, 'paper', { ao: 0.95, bevel: 0.004 });
        else sb.box(envX, y + h / 2 - rowH * 0.5, envZ, 0.016, rowH * 0.32, colW * 0.62, 'paper', { ao: 0.95, bevel: 0.004 });
        break;
      }
      case 'elevator': {
        // v4.3 — sealed elevator on the landing: brushed steel doors, call panel, red display.
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.14, h + 0.1, 'metal_dark', { offset: 0.028, ao: 0.88 });
        const alongX = a.nz !== 0;
        const tx = a.nz;
        const tz = -a.nx;
        for (const side of [-1, 1]) {
          const off = side * (w / 4);
          const px = a.x + tx * off + a.nx * 0.05;
          const pz = a.z + tz * off + a.nz * 0.05;
          const m = side < 0 ? 'metal_steel' : 'metal_dark';
          if (alongX) sb.box(px, y, pz, w / 2 - 0.03, h - 0.04, 0.03, m, { tile: 1.1, vary: true, aoBottom: 0.52, aoTop: 0.92, bevel: 0.01 });
          else sb.box(px, y, pz, 0.03, h - 0.04, w / 2 - 0.03, m, { tile: 1.1, vary: true, aoBottom: 0.52, aoTop: 0.92, bevel: 0.01 });
        }
        // Central seam.
        const sx = a.x + a.nx * 0.075;
        const sz = a.z + a.nz * 0.075;
        if (alongX) sb.box(sx, y, sz, 0.035, h, 0.012, 'metal_dark', { ao: 0.5 });
        else sb.box(sx, y, sz, 0.012, h, 0.035, 'metal_dark', { ao: 0.5 });
        // Call panel to the right of the doors (tangent -w/2 - 0.2).
        const poff = -w / 2 - 0.22;
        const px = a.x + tx * poff + a.nx * 0.07;
        const pz = a.z + tz * poff + a.nz * 0.07;
        if (alongX) {
          sb.box(px, y, pz, 0.15, 0.34, 0.04, 'panel_grey', { aoBottom: 0.72, aoTop: 0.94, bevel: 0.008 });
          sb.box(px, y + 0.05, pz + a.nz * 0.03, 0.06, 0.06, 0.014, 'exit_sign', { emit: 1.8, ao: 1 });
        } else {
          sb.box(px, y, pz, 0.04, 0.34, 0.15, 'panel_grey', { aoBottom: 0.72, aoTop: 0.94, bevel: 0.008 });
          sb.box(px + a.nx * 0.03, y + 0.05, pz, 0.014, 0.06, 0.06, 'exit_sign', { emit: 1.8, ao: 1 });
        }
        // Floor indicator above the doors.
        const dx = a.x + a.nx * 0.065;
        const dz = a.z + a.nz * 0.065;
        if (alongX) sb.box(dx, y + h / 2 + 0.17, dz, 0.44, 0.14, 0.035, 'exit_sign', { emit: 1.4, ao: 1 });
        else sb.box(dx, y + h / 2 + 0.17, dz, 0.035, 0.14, 0.44, 'exit_sign', { emit: 1.4, ao: 1 });
        addExtraLight({
          x: a.x + a.nx * 0.7,
          y: y + 0.25,
          z: a.z + a.nz * 0.7,
          r: 0.3,
          g: 0.42,
          b: 0.38,
          range: 3.8,
          flicker: 0.12,
          phase: 2.6,
        });
        break;
      }
      case 'breaker': {
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w + 0.08, h + 0.08, 'metal_dark', { offset: 0.03, ao: 0.84 });
        wallQuad(sb, a.x, a.z, a.nx, a.nz, y, w, h, 'panel_grey', { offset: 0.04 });
        // Conduit going up to the ceiling.
        const cx2 = a.x + a.nx * 0.08;
        const cz2 = a.z + a.nz * 0.08;
        sb.limb([cx2, y + h / 2 + 0.04, cz2], [cx2, H - 0.02, cz2], 0.035, 0.035, 'metal_dark', { segments: 8, ao: 0.8 });
        break;
      }
      case 'pipes': {
        const tx = a.nz;
        const tz = -a.nx;
        const px = a.x + a.nx * 0.12;
        const pz = a.z + a.nz * 0.12;
        for (const [dy, rad, m] of [
          [0, 0.06, 'metal_dark'],
          [-0.22, 0.045, 'metal_steel'],
        ] as [number, number, string][]) {
          sb.limb([px - tx * w * 0.5, y + dy, pz - tz * w * 0.5], [px + tx * w * 0.5, y + dy, pz + tz * w * 0.5], rad, rad, m, { segments: 10, ao: 0.78 });
        }
        for (const off of [-w * 0.35, 0, w * 0.35]) {
          sb.box(a.x + tx * off + a.nx * 0.07, y - 0.1, a.z + tz * off + a.nz * 0.07, a.nz !== 0 ? 0.05 : 0.1, 0.4, a.nz !== 0 ? 0.1 : 0.05, 'metal_dark', { aoBottom: 0.7 });
        }
        break;
      }
      case 'sink': {
        // Basin + pedestal.
        const alongX = a.nz !== 0;
        const bx = a.x + a.nx * 0.26;
        const bz = a.z + a.nz * 0.26;
        if (alongX) {
          sb.box(bx, 0.82, bz, w, 0.16, 0.48, 'plastic_white', { aoBottom: 0.7, aoTop: 0.95 });
          sb.box(bx, 0.5, a.z + a.nz * 0.12, 0.26, 0.56, 0.22, 'plastic_white', { aoBottom: 0.5, aoTop: 0.85 });
          addBoxCol(ctx, bx, bz, w, 0.46);
        } else {
          sb.box(bx, 0.82, bz, 0.48, 0.16, w, 'plastic_white', { aoBottom: 0.7, aoTop: 0.95 });
          sb.box(a.x + a.nx * 0.12, 0.5, bz, 0.22, 0.56, 0.26, 'plastic_white', { aoBottom: 0.5, aoTop: 0.85 });
          addBoxCol(ctx, bx, bz, 0.46, w);
        }
        // Faucet.
        const fx2 = a.x + a.nx * 0.12;
        const fz2 = a.z + a.nz * 0.12;
        sb.limb([fx2, 0.86, fz2], [fx2, 1.04, fz2], 0.024, 0.024, 'metal_steel', { segments: 8, ao: 0.9 });
        sb.limb([fx2, 1.04, fz2], [fx2 + a.nx * 0.2, 1.02, fz2 + a.nz * 0.2], 0.024, 0.02, 'metal_steel', { segments: 8, ao: 0.95 });
        break;
      }
      default:
        break;
    }
    void idx;
  };

  const drawProp = (p: PropDef, idx: number): void => {
    const kind = p.kind;
    if (kind === 'bench') {
      drawSofa(ctx, propInfo(p).cx, propInfo(p).cz, true);
      return;
    }
    if (WALL_MOUNTED.has(kind)) {
      drawWallProp(p, idx);
      return;
    }
    const info = propInfo(p);
    const cx = info.cx;
    const cz = info.cz;
    switch (kind) {
      case 'desk':
      case 'deskBare':
        drawDesk(ctx, cx, cz, info.solidW || 2.2, kind === 'deskBare');
        break;
      case 'chair':
        drawChair(ctx, p.x, p.y, !!p.flip);
        break;
      case 'plant':
        drawPlant(ctx, p.x, p.y);
        break;
      case 'vending':
        drawVending(ctx, cx, cz);
        break;
      case 'cabinet':
        drawCabinet(ctx, cx, cz);
        break;
      case 'shelf':
        drawShelf(ctx, cx, cz, info.solidW || 2);
        break;
      case 'sofa':
        drawSofa(ctx, cx, cz, false);
        break;
      case 'table':
        drawTable(ctx, cx, cz);
        break;
      case 'coffee':
        drawCoffee(ctx, cx, cz);
        break;
      case 'lockers':
        drawLockers(ctx, p.x, p.y);
        break;
      case 'water':
        drawWater(ctx, p.x, p.y);
        break;
      case 'stall':
        drawStall(ctx, p.x, p.y);
        break;
      case 'monitorBank':
        drawMonitorBank(ctx, cx, cz);
        break;
      case 'rack':
        drawRack(ctx, cx, cz);
        break;
      case 'terminal':
        drawTerminal(ctx, cx, cz);
        break;
      case 'trunk':
        drawTrunk(ctx, cx, cz);
        break;
      case 'boxes':
        drawBoxes(ctx, p.x, p.y);
        break;
      case 'cable':
        drawCable(ctx, p.x, p.y);
        break;
      case 'candle':
        drawCandle(ctx, p.x, p.y);
        break;
      case 'papers2':
        drawPapers(ctx, p.x, p.y);
        break;
      case 'postit':
        drawPostit(ctx, cx, cz);
        break;
      case 'magnetoscope':
        drawMagnetoscope(ctx, cx, cz);
        break;
      case 'corpse':
        drawCorpse(ctx, cx, cz);
        break;
      default:
        break;
    }
    void idx;
  };

  room.props.forEach((p, i) => drawProp(p, i));
  extraProps.forEach((p, i) => drawProp(p, 100 + i));

  // ── doors ────────────────────────────────────────────────────────────────
  const doors: DoorRuntime[] = [];
  const allowed = unlockedRooms(state.night);
  for (const d of room.doors) {
    const sealed = !allowed.includes(d.to) || (night >= 5 && d.night5Sealed === true && !state.flags[`unlock:${d.to}`]);
    let dx = d.x;
    let dz: number;
    let nx = 0;
    let nz = 1;
    if (d.bottom) {
      dz = bounds.zMax;
      nx = 0;
      nz = -1;
    } else {
      dz = bounds.zMin;
      nx = 0;
      nz = 1;
    }
    if (dx < bounds.xMin + 0.2) dx = bounds.xMin + 0.2;
    if (dx > bounds.xMax - 0.2) dx = bounds.xMax - 0.2;
    drawDoor(ctx, dx, dz, nx, nz, d.label, sealed);
    doors.push({
      x: dx + nx * 0.45,
      z: dz + nz * 0.45,
      nx,
      nz,
      label: d.label,
      to: d.to,
      sealed,
      spawnX: d.spawnX,
      spawnY: d.spawnY,
    });
  }

  // ── NPCs ─────────────────────────────────────────────────────────────────
  const hotspots: HotspotRuntime[] = [];
  const characters: CharacterUnit[] = [];
  const charSeeds: Record<string, number> = { leo: 0.7, ines: 1.3, sonia: 4.9, kessler: 7.4, ilya: 2.6, entity: 5.9 };
  room.npcs.forEach((npc) => {
    if (npc.nights && !npc.nights.includes(state.night)) return;
    if (npc.requiresFlag && !state.flags[npc.requiresFlag]) return;
    if (npc.hiddenByFlag && state.flags[npc.hiddenByFlag]) return;
    if (npc.id !== 'ilya' && (state.night >= 5 || state.flags.after_incident)) return;
    const kind = CHAR_STYLES[npc.id] ? npc.id : 'leo';
    const style = CHAR_STYLES[kind];
    const pose: CharPose = style.blanket ? 'seated' : 'stand';
    characters.push({
      key: `npc:${npc.id}`,
      kind,
      pose,
      mesh: buildCharacterMesh(style, pose),
      x: npc.x,
      z: npc.y,
      yaw: dirYaw(npc.dir),
      seed: charSeeds[kind] ?? 1.3,
    });
    addCircleCol(ctx, npc.x, npc.y, 0.34);
    const h: HotspotDef = {
      id: `npc_${npc.id}`,
      label: `Parler à ${npc.name}`,
      x: npc.x,
      y: npc.y,
      w: 1.8,
      h: 2,
      action: npc.action,
    };
    hotspots.push({
      id: h.id,
      label: h.label,
      action: h.action,
      x: npc.x,
      z: npc.y,
      y: 1.35,
      reach: 2.7,
    });
  });

  // ── hotspots from room data ──────────────────────────────────────────────
  for (const def of room.hotspots) {
    if (def.nights && !def.nights.includes(state.night)) continue;
    if (def.requiresFlag && !state.flags[def.requiresFlag]) continue;
    if (def.hiddenByFlag && state.flags[def.hiddenByFlag]) continue;
    let hx = def.x;
    let hz = def.y;
    let hy = 1.15;
    // Wall-mounted props project their matching hotspots onto the wall.
    const wantsKind = hotspotMountKind(def.label);
    let best: MountedProp | null = null;
    let bestD = 4.2;
    if (wantsKind) {
      for (const mp of ctx.mounted) {
        if (mp.kind !== wantsKind) continue;
        const dd = Math.hypot(mp.sourceX - def.x, mp.sourceZ - def.y);
        if (dd < bestD) {
          bestD = dd;
          best = mp;
        }
      }
    }
    if (best) {
      hx = best.x + best.nx * 0.38;
      hz = best.z + best.nz * 0.38;
      hy = best.mountY;
    }
    hotspots.push({ id: def.id, label: def.label, action: def.action, x: hx, z: hz, y: hy, reach: 2.75 });
  }

  // ── gore & decals ────────────────────────────────────────────────────────
  const bloodSpots: { x: number; z: number; seen: boolean }[] = [];
  const floorDecal = (x: number, z: number, w: number, d: number, matName: string, rot = 0, y = 0.012): void => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const pt = (lx: number, lz: number): Vec3 => [x + lx * c - lz * s, y, z + lx * s + lz * c];
    db.quad([pt(-w / 2, d / 2), pt(w / 2, d / 2), pt(w / 2, -d / 2), pt(-w / 2, -d / 2)], matName, { normal: [0, 1, 0], ao: 0.9, emit: 0 });
  };
  const wallDecal = (ax: number, az: number, nx: number, nz: number, y: number, w: number, h: number, matName: string, rot = 0): void => {
    wallQuad(db, ax, az, nx, nz, y, w, h, matName, { offset: 0.015, rot, emit: 0, ao: 0.92 });
  };
  // Soft contact shadows under large furniture.
  for (const p of allProps) {
    if (!p.solid) continue;
    const info = propInfo(p);
    const w = Math.max(0.7, info.solidW - 0.1) + 0.5;
    const d = Math.max(0.6, info.solidD) + 0.5;
    floorDecal(info.cx, info.cz, w, d, 'decal_shadow', 0, 0.009);
  }

  // ── v5.1 — enrichissement de toutes les pièces (toutes nuits) ────────────
  // Plinthes, plinthes murales, conduits, grilles, flaques, coulures, reflets.
  const er = rng(3100 + room.id.length * 31 + night * 7);
  const roomW = bounds.xMax - bounds.xMin;
  const roomD = bounds.zMax - bounds.zMin;
  const hasWindows = allProps.some((p) => p.kind === 'window');
  const nightWeather = hasWindows ? weatherForNight(night) : 0;
  if (!low) {
    // Moulure décorative (cimaise) sur le mur du fond et les murs latéraux.
    const railMat = room.floor === 'carpet' ? 'wood_dark' : 'metal_dark';
    if (bounds.zMin >= 0 && roomW > 5) {
      wallDecal(bounds.xMin + roomW * 0.5, bounds.zMin, 0, 1, 0.92, Math.max(2, roomW - 2.2), 0.085, railMat, 0);
      wallDecal(bounds.xMin + roomW * 0.5, bounds.zMin, 0, 1, 2.36, Math.max(2, roomW - 3.2), 0.045, railMat, 0);
    }
    // Grilles d’aération et conduits selon l’ambiance de la pièce.
    const ventX = [bounds.xMin + roomW * 0.24, bounds.xMin + roomW * 0.76];
    for (const vx of ventX) {
      if (vx < 2 || vx > GW - 2) continue;
      wallDecal(vx, bounds.zMin, 0, 1, H - 0.42, 0.62, 0.36, 'metal_dark', 0);
      for (let sl = -2; sl <= 2; sl++) {
        wallDecal(vx, bounds.zMin, 0, 1, H - 0.42 + sl * 0.055, 0.52, 0.018, 'metal_steel', 0);
      }
    }
    if (CONCRETE_ROOMS.has(room.id)) {
      const pipeY = H - 0.28;
      wallDecal(bounds.xMin + roomW * 0.5, bounds.zMin, 0, 1, pipeY, Math.max(2, roomW - 2.6), 0.075, 'metal_steel', 0);
      wallDecal(bounds.xMin + roomW * 0.5, bounds.zMin, 0, 2, pipeY + 0.085, 0.06, 0.06, 'metal_dark', Math.PI / 2);
    }
    // Coulures d’humidité sur les murs (plus nombreuses avec la pluie).
    const drips = nightWeather === 2 ? 4 : nightWeather === 3 ? 1 : 3;
    for (let i = 0; i < drips; i++) {
      const dx = bounds.xMin + 1.6 + er() * Math.max(1.4, roomW - 3.2);
      wallDecal(dx, bounds.zMin, 0, 1, H - 1.05 - er() * 0.25, 0.5 + er() * 0.45, 1.35 + er() * 0.7, 'decal_drip', (er() - 0.5) * 0.08);
    }
    const sideDrips = nightWeather === 0 ? 1 : 2;
    for (let i = 0; i < sideDrips; i++) {
      const dz = bounds.zMin + 1.8 + er() * Math.max(1.5, roomD - 3.6);
      const side = i % 2 === 0 ? bounds.xMin : bounds.xMax;
      wallDecal(side, dz, i % 2 === 0 ? 1 : -1, 0, 1.95 + er() * 0.2, 0.42 + er() * 0.4, 1.1 + er() * 0.55, 'decal_drip', (er() - 0.5) * 0.08);
    }
    // Traces de pas, frottements et poussière accumulée au sol.
    const scuffs = 4;
    for (let i = 0; i < scuffs; i++) {
      const sx = bounds.xMin + 1.4 + er() * Math.max(1.2, roomW - 2.8);
      const sz = bounds.zMin + 1.4 + er() * Math.max(1.2, roomD - 2.8);
      floorDecal(sx, sz, 0.8 + er() * 1.3, 0.5 + er() * 0.9, 'decal_grime', er() * 3.14, 0.0102);
    }
    // Reflets d’eau : entrées de porte et abords des fenêtres (pluie/orage/neige fondue).
    if (nightWeather !== 0) {
      const puddles = nightWeather === 2 ? 3 : nightWeather === 3 ? 1 : 2;
      for (let i = 0; i < puddles; i++) {
        const px = bounds.xMin + 2.0 + er() * Math.max(1.0, roomW - 4.0);
        const pz = bounds.zMin + 1.8 + er() * Math.max(1.0, roomD - 3.6);
        floorDecal(px, pz, 1.15 + er() * 0.9, 0.8 + er() * 0.6, 'decal_puddle', er() * 3.14, 0.0135);
        floorDecal(px + 0.4, pz - 0.3, 0.42 + er() * 0.3, 0.55 + er() * 0.3, 'decal_wet', er() * 3.14, 0.0145);
      }
    }
    // Feuilles et papiers épars pour les pièces sèches / administratives.
    if (room.id !== 'sous_sol' && room.id !== 'technique') {
      const sheets = room.floor === 'carpet' ? 3 : 2;
      for (let i = 0; i < sheets; i++) {
        const px = bounds.xMin + 1.6 + er() * Math.max(1.0, roomW - 3.2);
        const pz = bounds.zMin + 1.6 + er() * Math.max(1.0, roomD - 3.2);
        floorDecal(px, pz, 0.21 + er() * 0.06, 0.29 + er() * 0.07, 'paper', er() * 3.14, 0.0118);
      }
    }
  }

  // v5.1 — la météo déborde des vitres : neige sur les rebords, pluie au sol.
  if (!low) {
    const wNow = weatherForNight(night);
    for (const mp of ctx.mounted) {
      if (mp.kind !== 'window') continue;
      const wx = mp.x + mp.nx * 0.45;
      const wz = mp.z + mp.nz * 0.45;
      if (wNow === 3 || wNow === 4) {
        // Givre sur le mur près de la fenêtre et neige fondue au sol.
        wallDecal(mp.x + (mp.nx !== 0 ? 0.4 : 0.95), mp.z + (mp.nx !== 0 ? 0.95 : 0.4), mp.nx, mp.nz, 1.42, 0.52, 0.62, 'decal_frost', 0.05);
        floorDecal(wx, wz, 1.15, 0.9, 'decal_puddle', 0.2, 0.015);
      } else {
        floorDecal(wx, wz, 1.2, 0.9, 'decal_puddle', wNow === 2 ? 0.4 : 0.95, 0.0155);
        if (wNow === 2) wallDecal(mp.x + mp.nx * 0.01, mp.z + mp.nz * 0.01, mp.nx, mp.nz, 0.75, 1.1, 0.8, 'decal_wet', 0);
      }
    }
  }

  if (gore && night >= 4) {
    if (room.id === 'couloir') {
      floorDecal(9.4, 8.8, 1.7, 1.5, 'decal_blood', 0.32);
      floorDecal(19.6, 7.1, 1.15, 1.0, 'decal_blood', -1.2);
      bloodSpots.push({ x: 9.4, z: 8.8, seen: false });
      wallDecal(7.1, bounds.zMin, 0, 1, 1.35, 0.6, 0.7, 'decal_hand', -0.1);
      wallDecal(7.7, bounds.zMin, 0, 1, 1.02, 0.48, 0.56, 'decal_hand', 0.22);
      if (night >= 5) {
        wallDecal(16.2, bounds.zMin, 0, 1, 1.5, 1.55, 1.55, 'decal_scrawl', 0.02);
        floorDecal(23.2, 8.6, 1.5, 1.35, 'decal_blood', 0.6);
      }
    }
    if (room.id === 'salle') {
      floorDecal(7.3, 10.4, 1.3, 1.1, 'decal_blood', -0.6);
      floorDecal(14.8, 6.8, 0.9, 0.8, 'decal_blood', 1.4);
      bloodSpots.push({ x: 7.3, z: 10.4, seen: false });
      // Bloody hand on the poste 04 desk front.
      const desk = room.props.find((p) => p.x === 4.5 && p.kind === 'desk');
      if (desk) {
        const zFront = desk.y - 0.5 + 0.41;
        const x = desk.x + 1.1;
        db.quad(
          [
            [x, 0.45, zFront],
            [x + 0.42, 0.45, zFront],
            [x + 0.42, 0.92, zFront],
            [x, 0.92, zFront],
          ],
          'decal_hand',
          { normal: [0, 0, 1], ao: 0.95, emit: 0 },
        );
      }
    }
    if (room.id === 'technique') {
      if (night >= 5) {
        floorDecal(17.5, 8.7, 2.1, 1.8, 'decal_blood', 0.1);
        floorDecal(14.6, 9.6, 1.25, 1.05, 'decal_blood', 1.8);
        bloodSpots.push({ x: 17.5, z: 8.7, seen: false });
        wallDecal(15.7, bounds.zMin, 0, 1, 1.2, 0.66, 0.78, 'decal_hand', 0.18);
      }
      if (night >= 6) {
        floorDecal(21.2, 8.7, 1.9, 1.55, 'decal_blood', 0.3, 0.014);
      }
    }
    if (room.id === 'archives' && night >= 5 && !low) {
      wallDecal(16.9, bounds.zMin, 0, 1, 1.5, 1.35, 1.35, 'decal_scrawl', -0.03);
      floorDecal(12.6, 8.0, 0.75, 0.65, 'decal_hand', 0.15, 0.013);
      floorDecal(15.4, 9.9, 1.3, 1.1, 'decal_blood', 0.9);
    }
  } else if (gore && night >= 3) {
    // A few faint stains before the night turns.
    if (room.id === 'couloir') {
      floorDecal(9.4, 8.8, 1.2, 1.0, 'decal_blood', 0.32, 0.011);
    }
  }

  // v4.0 — the building decays through the week: damp streaks and floor stains.
  if (night >= 2 && !low) {
    const gc = night === 2 ? 2 : night === 3 ? 4 : night === 4 ? 6 : 8;
    const gr = rng(900 + room.id.length * 7 + night * 13);
    const spanX = Math.max(2, bounds.xMax - bounds.xMin - 2.4);
    for (let i = 0; i < gc; i++) {
      const gx = bounds.xMin + 1.2 + gr() * spanX;
      const gy = 1.0 + gr() * Math.max(0.4, H - 1.9);
      wallDecal(gx, bounds.zMin, 0, 1, gy, 1.3 + gr() * 1.3, 1.1 + gr() * 1.2, 'decal_grime', (gr() - 0.5) * 0.14);
    }
    const fc = Math.ceil(gc / 2);
    for (let i = 0; i < fc; i++) {
      const gx = bounds.xMin + 1.4 + gr() * Math.max(1, bounds.xMax - bounds.xMin - 2.8);
      const gz = bounds.zMin + 1.3 + gr() * Math.max(1, bounds.zMax - bounds.zMin - 2.6);
      floorDecal(gx, gz, 1.2 + gr() * 1.4, 1.0 + gr() * 1.2, 'decal_grime', gr() * 3, 0.0105);
    }
  }

  // Taped papers on the back wall of the main room on nights 5 and 6.
  if (night >= 5 && room.id === 'salle') {
    const r = rng(4411);
    for (let i = 0; i < 11; i++) {
      const x = 1.6 + i * 2.05 + (r() - 0.5) * 0.5;
      const y = 1.55 + (r() - 0.5) * 0.45;
      wallQuad(sb, x, bounds.zMin, 0, 1, y, 0.34, 0.44, 'paper', { offset: 0.016, rot: (r() - 0.5) * 0.22, ao: 0.86 });
    }
  }

  // v4.4 — traces lisibles laissées par la silhouette (pièce qu'elle vient de quitter).
  if (activeSign === 'trace' || activeSign === 'cold') {
    const cx = (bounds.xMin + bounds.xMax) / 2;
    const cz = (bounds.zMin + bounds.zMax) / 2;
    if (activeSign === 'trace') {
      const prints: [number, number, number][] = [
        [cx - 0.55, cz + 0.85, -0.4],
        [cx - 0.18, cz + 0.48, -0.35],
        [cx + 0.22, cz + 0.1, -0.3],
        [cx + 0.58, cz - 0.28, -0.28],
      ];
      for (const [fx, fz, rot] of prints) floorDecal(fx, fz, 0.3, 0.58, 'decal_wet', rot, 0.016);
      floorDecal(cx + 0.72, cz + 0.52, 0.72, 0.66, 'decal_frost', 0.4, 0.017);
      bloodSpots.push({ x: cx - 0.55, z: cz + 0.85, seen: false });
    } else {
      wallDecal(cx, bounds.zMin, 0, 1, 1.45, 0.82, 0.92, 'decal_frost', 0.05);
      floorDecal(cx + 0.72, cz + 0.52, 0.8, 0.72, 'decal_frost', 0.5, 0.016);
    }
  }

  // ── night 5+ corpse prop fallback for technique ──────────────────────────
  if (room.id === 'technique' && night >= 6) {
    // drawCorpse is also referenced from props when present; ensure it exists once.
    if (!room.props.some((p) => p.kind === 'corpse')) {
      drawCorpse(ctx, 21.2, 8.6);
    }
  }

  // ── blood stain in accueil for early ambience? keep rooms specific ────────
  void lampCount;

  // La météo n’existe que dans les pièces qui ont une fenêtre.
  const roomWeather = allProps.some((p) => p.kind === 'window') ? weatherForNight(night) : 0;

  // ── pale figure in the corridor (skinned, shown dynamically) ─────────────
  let entitySpawn: { x: number; z: number; yaw: number } | null = null;
  if (night >= 5 && room.id === 'couloir') {
    characters.push({
      key: 'entity',
      kind: 'entity',
      pose: 'stand',
      mesh: buildCharacterMesh(CHAR_STYLES.entity, 'stand'),
      x: 22.7,
      z: 5.6,
      yaw: -Math.PI / 2,
      seed: 5.9,
    });
    entitySpawn = { x: 22.7, z: 5.6, yaw: -Math.PI / 2 };
  }

  return {
    staticMesh: sb.finalize(),
    decalMesh: db.finalize(),
    characters,
    entitySpawn,
    marker: null,
    lights,
    boxes: ctx.boxes,
    circles: ctx.circles,
    hotspots,
    doors,
    bloodSpots,
    wallGrid,
    bounds,
    centroid,
    wallHeight: H,
    floor: room.floor,
    rain: roomWeather === 1 || roomWeather === 2,
    weather: roomWeather,
  };
}

/** Glowing amber waypoint dropped at the current objective. */
export function buildMarkerMesh(x: number, y: number, z: number): MeshData {
  const b = new MeshBuilder();
  const r = 0.1;
  const top: Vec3 = [x, y + 0.26, z];
  const bot: Vec3 = [x, y - 0.26, z];
  const ring: Vec3[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ring.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r]);
  }
  for (let i = 0; i < 6; i++) {
    const p0 = ring[i];
    const p1 = ring[(i + 1) % 6];
    const mid: Vec3 = [(p0[0] + p1[0]) / 2, y, (p0[2] + p1[2]) / 2];
    const nOut: Vec3 = [mid[0] - x, 0.3, mid[2] - z];
    b.tri(p0, p1, top, 'marker_amber', { emit: 1.3, ao: 1, normal: nOut });
    b.tri(p1, p0, bot, 'marker_amber', { emit: 1.3, ao: 1, normal: [nOut[0], -nOut[1], nOut[2]] });
  }
  // Small floating ring below the diamond.
  return b.finalize();
}
