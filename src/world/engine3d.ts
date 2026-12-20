/**
 * High-end WebGL 2 renderer for THE LAST CALL's 3D world.
 *
 * Pipeline: PBR (GGX, metal/roughness, ORM + normal + albedo texture arrays),
 * HDR MRT scene target, flashlight shadow map + 2 point-light cube shadows,
 * half-res SSAO, screen-space reflections, ray-marched volumetric flashlight
 * beam, multi-mip bloom with lens dirt, ACES tonemap + colour grade, FXAA.
 * A low-quality mode and an LDR fallback (no float render targets) are kept.
 */
import type { MeshData } from './geo3d';
import { LOW_MAT_SIZE, MAT_SIZE, MATERIAL_COUNT, generateDetailTexture, generateLensDirt, generateMaterials, mat } from './textures3d';
import { mat4Invert, mat4LookAt, mat4Multiply, mat4Perspective, type Mat4 } from './glmath';
import {
  Prog, destroySceneTarget, destroyTarget, freeMesh, makeSceneTarget, makeTarget, uploadMesh,
  type GpuMesh, type SceneTarget, type Target,
} from './glkit';
import { computeGrade, runPost, type GradeSettings, type PostProgs } from './engine-post';
import { DEPTH_FS, DEPTH_VS, MAIN_FS, MAIN_VS } from './shaders-main';
import {
  BRIGHT_FS, DOWN_FS, DUST_FS, DUST_VS, FINAL_FS, FS_VS, FXAA_FS, SSAO_BLUR_FS, SSAO_FS, SSR_FS, UP_FS, VOL_BLUR_FS, VOL_FS,
} from './shaders-post';

export const MAX_LIGHTS = 24;
export const LIGHT_SCALE = 21;
/** Flashlight brightness relative to the light scale. */
const FLASH_K = 0.8;
const SHADOW_SIZE = 2048;
const CUBE_SIZE = 512;
const NEAR = 0.045;
const FAR = 70;
const CUBE_NEAR = 0.08;
const CUBE_FAR = 26;
const DUST_COUNT = 640;
/** Texture-array layer of window glass (weather shader hook). */
const GLASS_LAYER = mat('glass_window').layer;
const CONE_INNER = Math.cos(0.19);
const CONE_OUTER = Math.cos(0.4);

const CUBE_DIRS: [number, number, number][] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CUBE_UPS: [number, number, number][] = [[0, -1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, -1, 0], [0, -1, 0]];

function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

export interface RenderLight {
  x: number;
  y: number;
  z: number;
  /** Linear RGB already multiplied by intensity; zero when the lamp is dark. */
  r: number;
  g: number;
  b: number;
  range: number;
  /** Emissive scale of fixtures bound to this light (default 1). */
  emit?: number;
}

export interface CameraParams {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  fov: number;
}

export interface SkinnedDraw {
  /** Key matching a mesh passed to `setCharacters`. */
  key: string;
  /** 24 world-space skin matrices (column-major mat4), see characters3d.ts. */
  bones: Float32Array;
  visible: boolean;
}

export interface FrameParams {
  time: number;
  lights: RenderLight[];
  flashOn: boolean;
  flashColor: [number, number, number];
  flashRange: number;
  fogColor: [number, number, number];
  fogDensity: number;
  ambient: number;
  exposure: number;
  flashSky: number;
  lowQuality: boolean;
  /** v4.0 — cut depth of field, grain and chromatic aberration when animations are reduced. */
  reduceMotion?: boolean;
  /** Per-frame character poses (NPCs and the pale figure). */
  characters?: SkinnedDraw[];
  markerVisible: boolean;
  bloomStrength: number;
  /** 0..1: stress colour shift (red edges, desaturation). */
  stress?: number;
  /** Night index, used to pick the default colour grade. */
  night?: number;
  /** Extra yaw/pitch (radians) applied to the flashlight beam only. */
  flashYawLag?: number;
  flashPitchLag?: number;
  /** v5.1 — 0 none, 1 rain, 2 storm (rain + lightning), 3 light snow. */
  weather?: number;
  /** v5.1 — 0..1 proximity of the pale figure for the fear post-process. */
  fearProx?: number;
  grade?: Partial<GradeSettings>;
}

export class Renderer3D {
  readonly gl: WebGL2RenderingContext;
  readonly hdr: boolean;
  readonly lowAtlas: boolean;
  private mainProg: Prog;
  private depthProg: Prog;
  private progs: PostProgs;
  private dustProg: Prog;
  private fsVao: WebGLVertexArrayObject;
  private fsVbo: WebGLBuffer;
  private dustVao: WebGLVertexArrayObject;
  private dustVbo: WebGLBuffer;
  private albedoTex: WebGLTexture;
  private normalTex: WebGLTexture;
  private ormTex: WebGLTexture;
  private detailTex: WebGLTexture;
  private lensDirtTex: WebGLTexture;
  private shadowFbo: WebGLFramebuffer;
  private shadowTex: WebGLTexture;
  private cubeFbo: WebGLFramebuffer;
  private cubeTex: [WebGLTexture, WebGLTexture];
  private scene: SceneTarget | null = null;
  private ldr: Target | null = null;
  private ssaoA: Target | null = null;
  private ssaoB: Target | null = null;
  private ssrT: Target | null = null;
  private volA: Target | null = null;
  private volB: Target | null = null;
  private bloom: Target[] = [];
  private width = 1;
  private height = 1;
  private staticMesh: GpuMesh | null = null;
  private decalMesh: GpuMesh | null = null;
  private charMeshes = new Map<string, GpuMesh>();
  private markerMesh: GpuMesh | null = null;
  private lightPos = new Float32Array(MAX_LIGHTS * 3);
  private lightCol = new Float32Array(MAX_LIGHTS * 3);
  private lightEmit = new Float32Array(MAX_LIGHTS * 3);
  private lightRange = new Float32Array(MAX_LIGHTS);
  private lightShadow = new Float32Array(MAX_LIGHTS);

  constructor(readonly canvas: HTMLCanvasElement, opts: { low?: boolean } = {}) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL 2 indisponible');
    this.gl = gl;
    this.lowAtlas = !!opts.low;
    this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));

    this.mainProg = new Prog(gl, MAIN_VS, MAIN_FS, 'principal');
    this.depthProg = new Prog(gl, DEPTH_VS, DEPTH_FS, 'profondeur');
    this.progs = {
      ssao: new Prog(gl, FS_VS, SSAO_FS, 'ssao'),
      ssaoBlur: new Prog(gl, FS_VS, SSAO_BLUR_FS, 'ssao-flou'),
      ssr: new Prog(gl, FS_VS, SSR_FS, 'ssr'),
      vol: new Prog(gl, FS_VS, VOL_FS, 'volume'),
      volBlur: new Prog(gl, FS_VS, VOL_BLUR_FS, 'volume-flou'),
      bright: new Prog(gl, FS_VS, BRIGHT_FS, 'bloom-seuil'),
      down: new Prog(gl, FS_VS, DOWN_FS, 'bloom-bas'),
      up: new Prog(gl, FS_VS, UP_FS, 'bloom-haut'),
      final: new Prog(gl, FS_VS, FINAL_FS, 'final'),
      fxaa: new Prog(gl, FS_VS, FXAA_FS, 'fxaa'),
    };
    this.dustProg = new Prog(gl, DUST_VS, DUST_FS, 'poussieres');

    // Fullscreen triangle.
    const fsVao = gl.createVertexArray();
    const fsVbo = gl.createBuffer();
    if (!fsVao || !fsVbo) throw new Error('Mémoire GPU insuffisante');
    this.fsVao = fsVao;
    this.fsVbo = fsVbo;
    gl.bindVertexArray(fsVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, fsVbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Suspended dust motes.
    const seeds = new Float32Array(DUST_COUNT * 4);
    let s = 987654321 | 0;
    const rnd = () => {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      return ((s >>> 8) & 0xffffff) / 0x1000000;
    };
    for (let i = 0; i < seeds.length; i++) seeds[i] = rnd();
    const dVao = gl.createVertexArray();
    const dVbo = gl.createBuffer();
    if (!dVao || !dVbo) throw new Error('Mémoire GPU insuffisante');
    this.dustVao = dVao;
    this.dustVbo = dVbo;
    gl.bindVertexArray(dVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, dVbo);
    gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    // Material texture arrays (albedo / normal / ORM).
    const S = this.lowAtlas ? LOW_MAT_SIZE : MAT_SIZE;
    const OS = S >> 1;
    const mkArray = (size: number): WebGLTexture => {
      const t = gl.createTexture();
      if (!t) throw new Error('Mémoire GPU insuffisante');
      const levels = Math.floor(Math.log2(size)) + 1;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, size, size, MATERIAL_COUNT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
      return t;
    };
    this.albedoTex = mkArray(S);
    this.normalTex = mkArray(S);
    this.ormTex = mkArray(OS);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    generateMaterials(S, (b) => {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.albedoTex);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, b.layer, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.albedo);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.normalTex);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, b.layer, S, S, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.normal);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.ormTex);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, b.layer, OS, OS, 1, gl.RGBA, gl.UNSIGNED_BYTE, b.orm);
    });
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const maxAniso = aniso ? (gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) : 1;
    for (const t of [this.albedoTex, this.normalTex, this.ormTex]) {
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maxAniso));
    }
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);

    const mkDataTex = (data: Uint8ClampedArray, size: number, repeat: boolean, mip: boolean): WebGLTexture => {
      const t = gl.createTexture();
      if (!t) throw new Error('Mémoire GPU insuffisante');
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
      return t;
    };
    this.detailTex = mkDataTex(generateDetailTexture(256), 256, true, true);
    this.lensDirtTex = mkDataTex(generateLensDirt(256), 256, false, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

    // Flashlight shadow map (depth + hardware compare, bilinear PCF).
    const shTex = gl.createTexture();
    const shFbo = gl.createFramebuffer();
    if (!shTex || !shFbo) throw new Error('Mémoire GPU insuffisante');
    this.shadowTex = shTex;
    this.shadowFbo = shFbo;
    gl.bindTexture(gl.TEXTURE_2D, shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);

    // Point-light cube shadow maps (depth compare, 6 faces each).
    const cubeFbo = gl.createFramebuffer();
    if (!cubeFbo) throw new Error('Mémoire GPU insuffisante');
    this.cubeFbo = cubeFbo;
    const mkCube = (): WebGLTexture => {
      const t = gl.createTexture();
      if (!t) throw new Error('Mémoire GPU insuffisante');
      gl.bindTexture(gl.TEXTURE_CUBE_MAP, t);
      gl.texStorage2D(gl.TEXTURE_CUBE_MAP, 1, gl.DEPTH_COMPONENT24, CUBE_SIZE, CUBE_SIZE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      return t;
    };
    this.cubeTex = [mkCube(), mkCube()];
    gl.bindFramebuffer(gl.FRAMEBUFFER, cubeFbo);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.frontFace(gl.CCW);
    gl.clearColor(0.006, 0.009, 0.012, 1);
  }

  /** Render resolution in device pixels. */
  setSize(pixelW: number, pixelH: number): void {
    const w = Math.max(64, Math.round(pixelW));
    const h = Math.max(64, Math.round(pixelH));
    if (w === this.width && h === this.height && this.scene) return;
    const gl = this.gl;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.destroyTargets();
    const hdr = this.hdr;
    this.scene = makeSceneTarget(gl, w, h, hdr);
    const hw = Math.max(1, w >> 1);
    const hh = Math.max(1, h >> 1);
    this.ssaoA = makeTarget(gl, hw, hh, false);
    this.ssaoB = makeTarget(gl, hw, hh, false);
    this.ssrT = makeTarget(gl, hw, hh, hdr);
    this.volA = makeTarget(gl, hw, hh, hdr);
    this.volB = makeTarget(gl, hw, hh, hdr);
    this.ldr = makeTarget(gl, w, h, false);
    this.bloom = [];
    let bw = hw;
    let bh = hh;
    for (let i = 0; i < 6 && bw >= 4 && bh >= 4; i++) {
      this.bloom.push(makeTarget(gl, Math.max(2, bw), Math.max(2, bh), hdr));
      bw >>= 1;
      bh >>= 1;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  get pixelWidth(): number {
    return this.width;
  }

  get pixelHeight(): number {
    return this.height;
  }

  setGeometry(staticMesh: MeshData, decalMesh: MeshData | null): void {
    const gl = this.gl;
    freeMesh(gl, this.staticMesh);
    freeMesh(gl, this.decalMesh);
    this.staticMesh = uploadMesh(gl, staticMesh);
    this.decalMesh = decalMesh && decalMesh.count > 0 ? uploadMesh(gl, decalMesh) : null;
  }

  /** Replace the skinned character meshes of the current room. */
  setCharacters(chars: { key: string; mesh: MeshData }[]): void {
    const gl = this.gl;
    for (const m of this.charMeshes.values()) freeMesh(gl, m);
    this.charMeshes.clear();
    for (const c of chars) {
      if (c.mesh.count > 0) this.charMeshes.set(c.key, uploadMesh(gl, c.mesh));
    }
  }

  setMarker(mesh: MeshData | null): void {
    const gl = this.gl;
    freeMesh(gl, this.markerMesh);
    this.markerMesh = mesh && mesh.count > 0 ? uploadMesh(gl, mesh) : null;
  }

  dispose(): void {
    const gl = this.gl;
    freeMesh(gl, this.staticMesh);
    freeMesh(gl, this.decalMesh);
    for (const m of this.charMeshes.values()) freeMesh(gl, m);
    this.charMeshes.clear();
    freeMesh(gl, this.markerMesh);
    this.destroyTargets();
    gl.deleteFramebuffer(this.shadowFbo);
    gl.deleteTexture(this.shadowTex);
    gl.deleteFramebuffer(this.cubeFbo);
    gl.deleteTexture(this.cubeTex[0]);
    gl.deleteTexture(this.cubeTex[1]);
    gl.deleteTexture(this.albedoTex);
    gl.deleteTexture(this.normalTex);
    gl.deleteTexture(this.ormTex);
    gl.deleteTexture(this.detailTex);
    gl.deleteTexture(this.lensDirtTex);
    this.mainProg.dispose();
    this.depthProg.dispose();
    this.dustProg.dispose();
    for (const p of Object.values(this.progs)) p.dispose();
    gl.deleteVertexArray(this.fsVao);
    gl.deleteBuffer(this.fsVbo);
    gl.deleteVertexArray(this.dustVao);
    gl.deleteBuffer(this.dustVbo);
  }

  private destroyTargets(): void {
    const gl = this.gl;
    destroySceneTarget(gl, this.scene);
    this.scene = null;
    destroyTarget(gl, this.ldr);
    destroyTarget(gl, this.ssaoA);
    destroyTarget(gl, this.ssaoB);
    destroyTarget(gl, this.ssrT);
    destroyTarget(gl, this.volA);
    destroyTarget(gl, this.volB);
    for (const t of this.bloom) destroyTarget(gl, t);
    this.ldr = null;
    this.ssaoA = null;
    this.ssaoB = null;
    this.ssrT = null;
    this.volA = null;
    this.volB = null;
    this.bloom = [];
  }

  render(camera: CameraParams, params: FrameParams): void {
    const scene = this.scene;
    const ldr = this.ldr;
    if (!scene || !ldr || !this.ssaoA || !this.ssaoB || !this.ssrT || !this.volA || !this.volB) return;
    const gl = this.gl;
    const low = !!params.lowQuality;
    const hq = !low && this.hdr;
    const w = this.width;
    const h = this.height;
    const time = params.time;
    const proj = mat4Perspective(camera.fov, w / h, NEAR, FAR);
    const invProj = mat4Invert(proj).slice();
    const eye: [number, number, number] = [camera.x, camera.y, camera.z];
    const fwd: [number, number, number] = [
      Math.sin(camera.yaw) * Math.cos(camera.pitch),
      Math.sin(camera.pitch),
      -Math.cos(camera.yaw) * Math.cos(camera.pitch),
    ];
    let rx = -fwd[2];
    let rz = fwd[0];
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    const ux = -rz * fwd[1];
    const uy = rz * fwd[0] - rx * fwd[2];
    const uz = rx * fwd[1];
    const cr = Math.cos(camera.roll);
    const sr = Math.sin(camera.roll);
    const up: [number, number, number] = [ux * cr + rx * sr, uy * cr, uz * cr + rz * sr];
    const view = mat4LookAt(eye, [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]], up);
    const viewProj = mat4Multiply(proj, view);
    const camWorld = mat4Invert(view).slice();

    // Flashlight beam (lags slightly behind fast camera turns).
    const fyaw = camera.yaw + (params.flashYawLag ?? 0);
    const fpitch = clamp(camera.pitch + (params.flashPitchLag ?? 0), -1.45, 1.45);
    const flashDir: [number, number, number] = [
      Math.sin(fyaw) * Math.cos(fpitch),
      Math.sin(fpitch),
      -Math.cos(fyaw) * Math.cos(fpitch),
    ];
    const lUp: [number, number, number] = Math.abs(flashDir[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
    const lView = mat4LookAt(eye, [eye[0] + flashDir[0], eye[1] + flashDir[1], eye[2] + flashDir[2]], lUp);
    const shadowVP = mat4Multiply(mat4Perspective((96 * Math.PI) / 180, 1, 0.05, 24), lView);

    // Lights.
    const lights = params.lights;
    const count = Math.min(MAX_LIGHTS, lights.length);
    this.lightPos.fill(0);
    this.lightCol.fill(0);
    this.lightEmit.fill(0);
    this.lightRange.fill(1);
    this.lightShadow.fill(0);
    for (let i = 0; i < count; i++) {
      const l = lights[i];
      this.lightPos[i * 3] = l.x;
      this.lightPos[i * 3 + 1] = l.y;
      this.lightPos[i * 3 + 2] = l.z;
      this.lightCol[i * 3] = l.r * LIGHT_SCALE;
      this.lightCol[i * 3 + 1] = l.g * LIGHT_SCALE;
      this.lightCol[i * 3 + 2] = l.b * LIGHT_SCALE;
      const em = 0.45 * (l.emit ?? 1);
      this.lightEmit[i * 3] = l.r * em;
      this.lightEmit[i * 3 + 1] = l.g * em;
      this.lightEmit[i * 3 + 2] = l.b * em;
      this.lightRange[i] = l.range;
    }
    const shadowLights: number[] = [];
    if (hq) {
      const cand: { i: number; imp: number }[] = [];
      for (let i = 0; i < count; i++) {
        const l = lights[i];
        const lum = l.r + l.g + l.b;
        if (lum > 0.12) cand.push({ i, imp: lum * l.range });
      }
      cand.sort((a, b) => b.imp - a.imp);
      for (let k = 0; k < Math.min(2, cand.length); k++) {
        shadowLights.push(cand[k].i);
        this.lightShadow[cand[k].i] = k + 1;
      }
    }
    const useFlashShadow = params.flashOn && !low;

    const drawDepth = (m: GpuMesh | null) => {
      if (!m) return;
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    };
    const drawMesh = (m: GpuMesh | null) => {
      if (!m) return;
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    };
    const chars = (params.characters ?? []).filter((c) => c.visible);
    const drawSkinned = (prog: Prog, ch: SkinnedDraw) => {
      const m = this.charMeshes.get(ch.key);
      if (!m) return;
      prog.f('uSkinned', 1);
      prog.m4a('uBones', ch.bones);
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
      prog.f('uSkinned', 0);
    };

    // ── Shadow passes ────────────────────────────────────────────────────────
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.CULL_FACE);
    if (useFlashShadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const dp = this.depthProg.use();
      dp.m4('uViewProj', shadowVP);
      dp.f('uTime', time);
      dp.f('uSkinned', 0);
      drawDepth(this.staticMesh);
      for (const ch of chars) drawSkinned(dp, ch);
    }
    if (shadowLights.length) {
      const cubeProj = mat4Perspective(Math.PI / 2, 1, CUBE_NEAR, CUBE_FAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.cubeFbo);
      const dp = this.depthProg.use();
      dp.f('uTime', time);
      dp.f('uSkinned', 0);
      for (let k = 0; k < shadowLights.length; k++) {
        const L = lights[shadowLights[k]];
        const pos: [number, number, number] = [L.x, L.y, L.z];
        const tex = this.cubeTex[k];
        for (let f = 0; f < 6; f++) {
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tex, 0);
          gl.viewport(0, 0, CUBE_SIZE, CUBE_SIZE);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          const d = CUBE_DIRS[f];
          const lv = mat4LookAt(pos, [pos[0] + d[0], pos[1] + d[1], pos[2] + d[2]], CUBE_UPS[f]);
          dp.m4('uViewProj', mat4Multiply(cubeProj, lv));
          dp.f('uSkinned', 0);
          drawDepth(this.staticMesh);
          for (const ch of chars) drawSkinned(dp, ch);
        }
      }
    }
    gl.bindVertexArray(null);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // ── Scene pass (MRT: HDR colour + view normal/roughness + depth) ────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.fbo);
    gl.viewport(0, 0, w, h);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.clearColor(params.fogColor[0], params.fogColor[1], params.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const mp = this.mainProg.use();
    mp.m4('uViewProj', viewProj);
    mp.m4('uView', view);
    mp.m4('uShadowVP', shadowVP);
    mp.f('uTime', time);
    mp.f('uGlassLayer', GLASS_LAYER);
    const wk = params.weather ?? 0;
    mp.v3('uWeather', wk === 1 ? 1.05 : wk === 2 ? 1.4 : 0, wk === 3 ? 1 : wk === 4 ? 2.0 : 0, wk === 2 ? params.flashSky : 0);
    mp.f('uSkinned', 0);
    mp.v3('uCamPos', eye[0], eye[1], eye[2]);
    mp.v3('uFogColor', params.fogColor[0], params.fogColor[1], params.fogColor[2]);
    mp.f('uFogDensity', params.fogDensity);
    const amb = params.ambient + params.flashSky * 4.0;
    mp.v3('uAmbSky', 0.048 * amb + params.flashSky * 0.1, 0.06 * amb + params.flashSky * 0.12, 0.086 * amb + params.flashSky * 0.16);
    mp.v3('uAmbGround', 0.026 * amb, 0.022 * amb, 0.019 * amb);
    mp.tex('uAlbedo', 0, gl.TEXTURE_2D_ARRAY, this.albedoTex);
    mp.tex('uNormalMap', 1, gl.TEXTURE_2D_ARRAY, this.normalTex);
    mp.tex('uORM', 2, gl.TEXTURE_2D_ARRAY, this.ormTex);
    mp.tex('uDetail', 3, gl.TEXTURE_2D, this.detailTex);
    mp.tex('uShadowMap', 4, gl.TEXTURE_2D, this.shadowTex);
    mp.tex('uCube0', 5, gl.TEXTURE_CUBE_MAP, this.cubeTex[0]);
    mp.tex('uCube1', 6, gl.TEXTURE_CUBE_MAP, this.cubeTex[1]);
    mp.f('uShadowEnable', useFlashShadow ? 1 : 0);
    mp.f('uAlphaMode', 0);
    mp.f('uFlashOn', params.flashOn ? 1 : 0);
    mp.v3('uFlashPos', eye[0], eye[1], eye[2]);
    mp.v3('uFlashDir', flashDir[0], flashDir[1], flashDir[2]);
    mp.v3('uFlashColor', params.flashColor[0] * LIGHT_SCALE * FLASH_K, params.flashColor[1] * LIGHT_SCALE * FLASH_K, params.flashColor[2] * LIGHT_SCALE * FLASH_K);
    mp.f('uFlashRange', params.flashRange);
    mp.v2('uFlashCone', CONE_INNER, CONE_OUTER);
    mp.i('uLightCount', count);
    mp.v3a('uLightPos', this.lightPos);
    mp.v3a('uLightCol', this.lightCol);
    mp.v3a('uLightEmit', this.lightEmit);
    mp.fa('uLightRange', this.lightRange);
    mp.fa('uLightShadow', this.lightShadow);

    drawMesh(this.staticMesh);
    for (const ch of chars) drawSkinned(mp, ch);
    mp.f('uSkinned', 0);
    if (params.markerVisible) drawMesh(this.markerMesh);

    // Dust motes caught by the flashlight beam.
    if (!low && params.flashOn) {
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      const dp = this.dustProg.use();
      dp.m4('uViewProj', viewProj);
      dp.v3('uCamPos', eye[0], eye[1], eye[2]);
      dp.v3('uFlashDir', flashDir[0], flashDir[1], flashDir[2]);
      dp.v3('uFlashCol', params.flashColor[0] * 0.9, params.flashColor[1] * 0.9, params.flashColor[2] * 0.9);
      dp.v2('uCone', CONE_INNER, CONE_OUTER);
      dp.f('uFlashOn', 1);
      dp.f('uTime', time);
      dp.f('uPointScale', h / (2 * Math.tan(camera.fov / 2)));
      gl.bindVertexArray(this.dustVao);
      gl.drawArrays(gl.POINTS, 0, DUST_COUNT);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // Decals: alpha blended, no depth write, colour attachment only.
    if (this.decalMesh) {
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      mp.use();
      mp.f('uAlphaMode', 1);
      drawMesh(this.decalMesh);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    gl.bindVertexArray(null);

    // ── Post-processing ──────────────────────────────────────────────────────
    const stress = clamp(params.stress ?? 0, 0, 1);
    const baseGrade = computeGrade(params.night ?? 1, stress);
    const grade: GradeSettings = params.grade
      ? {
          shadowTint: params.grade.shadowTint ?? baseGrade.shadowTint,
          highTint: params.grade.highTint ?? baseGrade.highTint,
          lift: params.grade.lift ?? baseGrade.lift,
          saturation: params.grade.saturation ?? baseGrade.saturation,
          contrast: params.grade.contrast ?? baseGrade.contrast,
        }
      : baseGrade;
    const bloom = low ? this.bloom.slice(0, Math.min(3, this.bloom.length)) : this.bloom;
    runPost(gl, {
      fsVao: this.fsVao,
      width: w,
      height: h,
      near: NEAR,
      far: FAR,
      hq,
      hdr: this.hdr,
      low,
      reduceMotion: !!params.reduceMotion,
      aoComputed: hq,
      ssrComputed: hq,
      volComputed: hq && useFlashShadow,
      time,
      progs: this.progs,
      scene,
      ssaoA: this.ssaoA,
      ssaoB: this.ssaoB,
      ssrT: this.ssrT,
      volA: this.volA,
      volB: this.volB,
      bloom,
      ldr,
      detailTex: this.detailTex,
      shadowTex: this.shadowTex,
      lensDirt: this.lensDirtTex,
      proj,
      invProj,
      shadowVP,
      camWorld,
      camPos: eye,
      flashOn: params.flashOn,
      flashPos: eye,
      flashDir,
      flashColor: [params.flashColor[0] * LIGHT_SCALE * FLASH_K, params.flashColor[1] * LIGHT_SCALE * FLASH_K, params.flashColor[2] * LIGHT_SCALE * FLASH_K],
      flashRange: params.flashRange,
      cone: [CONE_INNER, CONE_OUTER],
      exposure: params.exposure,
      bloomStrength: params.bloomStrength,
      grade,
      stress,
      fearProx: params.fearProx ?? 0,
      flashCol: [params.flashSky * 0.1, params.flashSky * 0.12, params.flashSky * 0.13],
    });
  }
}
