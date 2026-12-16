/**
 * Compact WebGL 2 renderer for THE LAST CALL's 3D world.
 *
 * Features: normal-mapped PBR-ish surfaces, up to 16 point lights, a
 * shadow-casting flashlight, exponential fog, ACES tone mapping, bloom and a
 * final grade (vignette, grain, slight chromatic aberration).
 */
import type { MeshData } from './geo3d';
import { ATLAS_SIZE, getAtlas } from './textures3d';

export const MAX_LIGHTS = 16;
const SHADOW_SIZE = 1024;

// ── mat4 helpers (column-major) ─────────────────────────────────────────────

export type Mat4 = Float32Array;

export function mat4Perspective(fovy: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovy / 2);
  const nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}

export function mat4LookAt(eye: [number, number, number], target: [number, number, number], up: [number, number, number]): Mat4 {
  let zx = eye[0] - target[0];
  let zy = eye[1] - target[1];
  let zz = eye[2] - target[2];
  let l = Math.hypot(zx, zy, zz) || 1;
  zx /= l;
  zy /= l;
  zz /= l;
  let xx = up[1] * zz - up[2] * zy;
  let xy = up[2] * zx - up[0] * zz;
  let xz = up[0] * zy - up[1] * zx;
  l = Math.hypot(xx, xy, xz) || 1;
  xx /= l;
  xy /= l;
  xz /= l;
  const yx = zy * xz - zz * xy;
  const yy = zz * xx - zx * xz;
  const yz = zx * xy - zy * xx;
  return new Float32Array([
    xx,
    yx,
    zx,
    0,
    xy,
    yy,
    zy,
    0,
    xz,
    yz,
    zz,
    0,
    -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
    -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
    -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
    1,
  ]);
}

export function mat4Multiply(a: Mat4, b: Mat4): Mat4 {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
  }
  return o;
}

// ── shaders ─────────────────────────────────────────────────────────────────

const MAIN_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec3 aMisc;
layout(location=4) in vec2 aAnim;
uniform mat4 uViewProj;
uniform float uTime;
out vec3 vPos;
out vec3 vNormal;
out vec2 vUV;
out float vAO;
out float vRough;
out float vEmit;
void main() {
  vec3 p = aPos;
  if (aAnim.x > 0.0) {
    float w = aAnim.x;
    float ph = aAnim.y;
    p.x += sin(uTime * 1.05 + ph) * 0.015 * w;
    p.z += cos(uTime * 0.8 + ph * 1.37) * 0.011 * w;
    p.y += sin(uTime * 1.55 + ph) * 0.004 * w;
  }
  vPos = p;
  vNormal = aNormal;
  vUV = aUV;
  vAO = aMisc.x;
  vRough = aMisc.y;
  vEmit = aMisc.z;
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const MAIN_FS = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
#define MAXL ${MAX_LIGHTS}
in vec3 vPos;
in vec3 vNormal;
in vec2 vUV;
in float vAO;
in float vRough;
in float vEmit;
uniform sampler2D uAlbedo;
uniform sampler2D uNormalMap;
uniform sampler2DShadow uShadowMap;
uniform mat4 uShadowVP;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform float uAmbient;
uniform float uExposure;
uniform float uAlphaMode;
uniform float uShadowEnable;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform vec3 uFlashColor;
uniform float uFlashRange;
uniform vec2 uFlashCone;
uniform float uFlashOn;
uniform int uLightCount;
uniform vec3 uLightPos[MAXL];
uniform vec3 uLightCol[MAXL];
uniform float uLightRange[MAXL];
out vec4 fragColor;

float shadowFactor(vec3 P, vec3 N) {
  if (uShadowEnable < 0.5) return 1.0;
  vec4 sp = uShadowVP * vec4(P + N * 0.035, 1.0);
  vec3 proj = sp.xyz / sp.w * 0.5 + 0.5;
  if (proj.x < 0.002 || proj.x > 0.998 || proj.y < 0.002 || proj.y > 0.998 || proj.z > 1.0) return 1.0;
  float bias = 0.0016;
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      sum += texture(uShadowMap, vec3(proj.xy + vec2(float(x), float(y)) * texel * 1.35, proj.z - bias));
    }
  }
  return sum / 9.0;
}

void main() {
  vec4 tex = texture(uAlbedo, vUV);
  if (uAlphaMode > 0.5 && tex.a < 0.03) discard;
  vec3 albedo = pow(tex.rgb, vec3(2.2));
  vec3 nm = texture(uNormalMap, vUV).xyz * 2.0 - 1.0;
  vec3 N = normalize(vNormal);
  // Derivative-based tangent frame: works for any geometry without tangents.
  vec3 dp1 = dFdx(vPos);
  vec3 dp2 = dFdy(vPos);
  vec2 duv1 = dFdx(vUV);
  vec2 duv2 = dFdy(vUV);
  vec3 dp2perp = cross(dp2, N);
  vec3 dp1perp = cross(N, dp1);
  vec3 T = dp2perp * duv1.x + dp1perp * duv2.x;
  vec3 B = dp2perp * duv1.y + dp1perp * duv2.y;
  float invmax = inversesqrt(max(dot(T, T), dot(B, B)) + 1e-9);
  vec3 Nm = normalize(mat3(T * invmax, B * invmax, N) * vec3(nm.x, nm.y, max(nm.z, 0.15)));
  if (!gl_FrontFacing) Nm = -Nm;
  vec3 V = normalize(uCamPos - vPos);
  float rough = clamp(vRough, 0.04, 1.0);
  float ao = clamp(vAO, 0.0, 1.0);
  vec3 color = vec3(0.0);

  // Very low ambient light from the ceiling: keeps silhouettes readable.
  vec3 sky = mix(vec3(0.046, 0.06, 0.076), vec3(0.068, 0.072, 0.08), Nm.y * 0.5 + 0.5);
  color += albedo * sky * uAmbient * ao;

  // Point lights (ceiling lamps, screens, candles).
  for (int i = 0; i < MAXL; i++) {
    if (i >= uLightCount) break;
    vec3 Lv = uLightPos[i] - vPos;
    float d = length(Lv);
    float rng = uLightRange[i];
    if (d > rng || d < 0.0001) continue;
    vec3 L = Lv / d;
    float ndl = max(dot(Nm, L), 0.0);
    if (ndl <= 0.0) continue;
    float att = clamp(1.0 - d / rng, 0.0, 1.0);
    att = att * att * 2.9 / (1.0 + 0.13 * d * d);
    vec3 H = normalize(V + L);
    float nh = max(dot(Nm, H), 0.0);
    float spow = mix(220.0, 8.0, rough * rough);
    float spec = pow(nh, spow) * (0.035 + 0.42 * (1.0 - rough));
    color += uLightCol[i] * att * ndl * (albedo + vec3(spec)) * mix(ao, 1.0, 0.2);
  }

  // Flashlight with shadow map.
  if (uFlashOn > 0.5) {
    vec3 Lv = uFlashPos - vPos;
    float d = length(Lv);
    if (d < uFlashRange && d > 0.0001) {
      vec3 L = Lv / d;
      float cosA = dot(-L, uFlashDir);
      float cone = smoothstep(uFlashCone.y, uFlashCone.x, cosA);
      if (cone > 0.001) {
        float ndl = max(dot(Nm, L), 0.0);
        float att = pow(clamp(1.0 - d / uFlashRange, 0.0, 1.0), 1.4) * 4.4 / (1.0 + 0.16 * d * d);
        float sh = shadowFactor(vPos, normalize(vNormal));
        vec3 H = normalize(V + L);
        float nh = max(dot(Nm, H), 0.0);
        float spow = mix(200.0, 10.0, rough * rough);
        float spec = pow(nh, spow) * (0.05 + 0.5 * (1.0 - rough));
        color += uFlashColor * (cone * att * ndl * sh) * (albedo + vec3(spec)) * mix(ao, 1.0, 0.35);
      }
    }
  }

  // Emissive surfaces.
  if (vEmit > 0.0) {
    color += albedo * vEmit * 2.1;
  } else if (vEmit < -0.5) {
    int li = int(-vEmit - 0.5);
    if (li >= 0 && li < MAXL) color += albedo * uLightCol[li] * 0.82;
  }

  float dist = length(uCamPos - vPos);
  float fog = 1.0 - exp(-uFogDensity * dist);
  color = mix(color, uFogColor, clamp(fog, 0.0, 1.0));

  color *= uExposure;
  vec3 x = max(color, vec3(0.0));
  vec3 aces = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  color = pow(clamp(aces, 0.0, 1.0), vec3(1.0 / 2.2));
  if (uAlphaMode > 0.5) fragColor = vec4(color, tex.a);
  else fragColor = vec4(color, 1.0);
}`;

const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=4) in vec2 aAnim;
uniform mat4 uViewProj;
uniform float uTime;
void main() {
  vec3 p = aPos;
  if (aAnim.x > 0.0) {
    p.x += sin(uTime * 1.05 + aAnim.y) * 0.015 * aAnim.x;
    p.z += cos(uTime * 0.8 + aAnim.y * 1.37) * 0.011 * aAnim.x;
    p.y += sin(uTime * 1.55 + aAnim.y) * 0.004 * aAnim.x;
  }
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const DEPTH_FS = `#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(1.0); }`;

const FS_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uThreshold;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float k = max(l - uThreshold, 0.0) / max(l, 0.0001);
  o = vec4(c * k, 1.0);
}`;

const BLUR_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uDir;
out vec4 o;
void main() {
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += (texture(uTex, vUv + uDir * 1.3846).rgb + texture(uTex, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture(uTex, vUv + uDir * 3.2308).rgb + texture(uTex, vUv - uDir * 3.2308).rgb) * 0.070270;
  o = vec4(c, 1.0);
}`;

const FINAL_FS = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uTime;
uniform float uBloomStrength;
uniform float uVignette;
uniform float uGrain;
uniform vec3 uFlash;
out vec4 o;
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 ca = c * r2 * 0.012;
  vec3 col;
  col.r = texture(uScene, vUv + ca).r;
  col.g = texture(uScene, vUv).g;
  col.b = texture(uScene, vUv - ca).b;
  vec3 bloom = texture(uBloom, vUv).rgb;
  col += bloom * uBloomStrength;
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(col, col * vec3(0.92, 1.0, 1.05), (1.0 - smoothstep(0.0, 0.42, l)) * 0.4);
  float vig = smoothstep(0.92, 0.22, sqrt(r2) * uVignette);
  col *= mix(0.46, 1.0, vig);
  float g = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime) * 73.0) - 0.5;
  col += g * uGrain;
  col += uFlash;
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// ── GL helpers ──────────────────────────────────────────────────────────────

function compile(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type);
  if (!sh) throw new Error('Shader WebGL refusé');
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) ?? 'erreur inconnue';
    gl.deleteShader(sh);
    throw new Error(`Compilation shader échouée : ${log}`);
  }
  return sh;
}

function link(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string, name: string): WebGLProgram {
  const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Programme WebGL refusé');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) ?? 'erreur inconnue';
    gl.deleteProgram(prog);
    throw new Error(`Édition de liens ${name} échouée : ${log}`);
  }
  return prog;
}

interface GpuMesh {
  vao: WebGLVertexArrayObject;
  vbo: WebGLBuffer;
  count: number;
}

function uploadMesh(gl: WebGL2RenderingContext, mesh: MeshData): GpuMesh {
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  if (!vao || !vbo) throw new Error('Mémoire GPU insuffisante');
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  const stride = 13 * 4;
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 2, gl.FLOAT, false, stride, 24);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 3, gl.FLOAT, false, stride, 32);
  gl.enableVertexAttribArray(4);
  gl.vertexAttribPointer(4, 2, gl.FLOAT, false, stride, 44);
  gl.bindVertexArray(null);
  return { vao, vbo, count: mesh.count };
}

function freeMesh(gl: WebGL2RenderingContext, m: GpuMesh | null): void {
  if (!m) return;
  gl.deleteVertexArray(m.vao);
  gl.deleteBuffer(m.vbo);
}

function makeTexture(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement): WebGLTexture {
  const tex = gl.createTexture();
  if (!tex) throw new Error('Texture WebGL refusée');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) {
    const max = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
    gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, max));
  }
  return tex;
}

function makeTarget(gl: WebGL2RenderingContext, w: number, h: number, withDepth: boolean): { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer | null } {
  const fbo = gl.createFramebuffer();
  const tex = gl.createTexture();
  if (!fbo || !tex) throw new Error('Framebuffer WebGL refusé');
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let depth: WebGLRenderbuffer | null = null;
  if (withDepth) {
    depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error(`Framebuffer incomplet (0x${status.toString(16)})`);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { fbo, tex, depth };
}

function destroyTarget(gl: WebGL2RenderingContext, t: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer | null } | null): void {
  if (!t) return;
  gl.deleteFramebuffer(t.fbo);
  gl.deleteTexture(t.tex);
  if (t.depth) gl.deleteRenderbuffer(t.depth);
}

// ── renderer ────────────────────────────────────────────────────────────────

export interface RenderLight {
  x: number;
  y: number;
  z: number;
  /** Linear RGB already multiplied by intensity; zero when the lamp is dark. */
  r: number;
  g: number;
  b: number;
  range: number;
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
  entityVisible: boolean;
  markerVisible: boolean;
  bloomStrength: number;
}

export class Renderer3D {
  readonly gl: WebGL2RenderingContext;
  private mainProg: WebGLProgram;
  private depthProg: WebGLProgram;
  private brightProg: WebGLProgram;
  private blurProg: WebGLProgram;
  private finalProg: WebGLProgram;
  private fsVao: WebGLVertexArrayObject;
  private fsVbo: WebGLBuffer;
  private albedoTex: WebGLTexture;
  private normalTex: WebGLTexture;
  private shadowTex: WebGLTexture;
  private shadowFbo: WebGLFramebuffer;
  private sceneTarget: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer | null } | null = null;
  private bloomA: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer | null } | null = null;
  private bloomB: { fbo: WebGLFramebuffer; tex: WebGLTexture; depth: WebGLRenderbuffer | null } | null = null;
  private width = 1;
  private height = 1;
  private staticMesh: GpuMesh | null = null;
  private decalMesh: GpuMesh | null = null;
  private entityMesh: GpuMesh | null = null;
  private markerMesh: GpuMesh | null = null;
  private viewProj: Mat4 = mat4Perspective(1, 1, 0.04, 60);
  private shadowVP: Mat4 = mat4Perspective(1, 1, 0.04, 20);
  private lightPos = new Float32Array(MAX_LIGHTS * 3);
  private lightCol = new Float32Array(MAX_LIGHTS * 3);
  private lightRange = new Float32Array(MAX_LIGHTS);

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: true,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('WebGL 2 indisponible');
    this.gl = gl;
    this.mainProg = link(gl, MAIN_VS, MAIN_FS, 'principal');
    this.depthProg = link(gl, DEPTH_VS, DEPTH_FS, 'profondeur');
    this.brightProg = link(gl, FS_VS, BRIGHT_FS, 'bloom');
    this.blurProg = link(gl, FS_VS, BLUR_FS, 'flou');
    this.finalProg = link(gl, FS_VS, FINAL_FS, 'final');

    const atlas = getAtlas();
    this.albedoTex = makeTexture(gl, atlas.albedo);
    this.normalTex = makeTexture(gl, atlas.normal);

    // Shadow map (depth texture, hardware compare).
    const shadowTex = gl.createTexture();
    const shadowFbo = gl.createFramebuffer();
    if (!shadowTex || !shadowFbo) throw new Error('Mémoire GPU insuffisante');
    this.shadowTex = shadowTex;
    this.shadowFbo = shadowFbo;
    gl.bindTexture(gl.TEXTURE_2D, shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW_SIZE, SHADOW_SIZE, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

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
    if (w === this.width && h === this.height && this.sceneTarget) return;
    const gl = this.gl;
    this.width = w;
    this.height = h;
    this.canvas.width = w;
    this.canvas.height = h;
    destroyTarget(gl, this.sceneTarget);
    destroyTarget(gl, this.bloomA);
    destroyTarget(gl, this.bloomB);
    this.sceneTarget = makeTarget(gl, w, h, true);
    const bw = Math.max(32, Math.round(w / 4));
    const bh = Math.max(32, Math.round(h / 4));
    this.bloomA = makeTarget(gl, bw, bh, false);
    this.bloomB = makeTarget(gl, bw, bh, false);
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

  setEntity(mesh: MeshData | null): void {
    const gl = this.gl;
    freeMesh(gl, this.entityMesh);
    this.entityMesh = mesh && mesh.count > 0 ? uploadMesh(gl, mesh) : null;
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
    freeMesh(gl, this.entityMesh);
    freeMesh(gl, this.markerMesh);
    destroyTarget(gl, this.sceneTarget);
    destroyTarget(gl, this.bloomA);
    destroyTarget(gl, this.bloomB);
    gl.deleteFramebuffer(this.shadowFbo);
    gl.deleteTexture(this.shadowTex);
    gl.deleteTexture(this.albedoTex);
    gl.deleteTexture(this.normalTex);
    gl.deleteProgram(this.mainProg);
    gl.deleteProgram(this.depthProg);
    gl.deleteProgram(this.brightProg);
    gl.deleteProgram(this.blurProg);
    gl.deleteProgram(this.finalProg);
    gl.deleteVertexArray(this.fsVao);
    gl.deleteBuffer(this.fsVbo);
  }

  private drawScene(prog: WebGLProgram, params: FrameParams, lights: RenderLight[], camera: CameraParams, alphaMode: boolean): void {
    const gl = this.gl;
    gl.useProgram(prog);
    const flashDir = [Math.sin(camera.yaw) * Math.cos(camera.pitch), Math.sin(camera.pitch), -Math.cos(camera.yaw) * Math.cos(camera.pitch)];
    const eye: [number, number, number] = [camera.x, camera.y, camera.z];

    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uViewProj'), false, this.viewProj);
    gl.uniform1f(gl.getUniformLocation(prog, 'uTime'), params.time);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uShadowVP'), false, this.shadowVP);
    gl.uniform3f(gl.getUniformLocation(prog, 'uCamPos'), eye[0], eye[1], eye[2]);
    gl.uniform3f(gl.getUniformLocation(prog, 'uFogColor'), params.fogColor[0], params.fogColor[1], params.fogColor[2]);
    gl.uniform1f(gl.getUniformLocation(prog, 'uFogDensity'), params.fogDensity);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAmbient'), params.ambient + params.flashSky * 4.0);
    gl.uniform1f(gl.getUniformLocation(prog, 'uExposure'), params.exposure);
    gl.uniform1f(gl.getUniformLocation(prog, 'uAlphaMode'), alphaMode ? 1 : 0);
    gl.uniform1f(gl.getUniformLocation(prog, 'uShadowEnable'), params.lowQuality || alphaMode ? 0 : 1);
    gl.uniform3f(gl.getUniformLocation(prog, 'uFlashPos'), eye[0], eye[1], eye[2]);
    gl.uniform3f(gl.getUniformLocation(prog, 'uFlashDir'), flashDir[0], flashDir[1], flashDir[2]);
    gl.uniform3f(gl.getUniformLocation(prog, 'uFlashColor'), params.flashColor[0], params.flashColor[1], params.flashColor[2]);
    gl.uniform1f(gl.getUniformLocation(prog, 'uFlashRange'), params.flashRange);
    gl.uniform2f(gl.getUniformLocation(prog, 'uFlashCone'), Math.cos(0.24), Math.cos(0.46));
    gl.uniform1f(gl.getUniformLocation(prog, 'uFlashOn'), params.flashOn ? 1 : 0);

    const count = Math.min(MAX_LIGHTS, lights.length);
    this.lightPos.fill(0);
    this.lightCol.fill(0);
    this.lightRange.fill(1);
    for (let i = 0; i < count; i++) {
      const l = lights[i];
      this.lightPos[i * 3] = l.x;
      this.lightPos[i * 3 + 1] = l.y;
      this.lightPos[i * 3 + 2] = l.z;
      this.lightCol[i * 3] = l.r;
      this.lightCol[i * 3 + 1] = l.g;
      this.lightCol[i * 3 + 2] = l.b;
      this.lightRange[i] = l.range;
    }
    gl.uniform1i(gl.getUniformLocation(prog, 'uLightCount'), count);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uLightPos'), this.lightPos);
    gl.uniform3fv(gl.getUniformLocation(prog, 'uLightCol'), this.lightCol);
    gl.uniform1fv(gl.getUniformLocation(prog, 'uLightRange'), this.lightRange);
    gl.uniform1i(gl.getUniformLocation(prog, 'uAlbedo'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'uNormalMap'), 1);
    gl.uniform1i(gl.getUniformLocation(prog, 'uShadowMap'), 2);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.albedoTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.normalTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

    const draw = (m: GpuMesh | null) => {
      if (!m) return;
      gl.bindVertexArray(m.vao);
      gl.drawArrays(gl.TRIANGLES, 0, m.count);
    };

    if (alphaMode) {
      draw(this.decalMesh);
    } else {
      draw(this.staticMesh);
      if (params.entityVisible) draw(this.entityMesh);
      if (params.markerVisible) draw(this.markerMesh);
    }
    gl.bindVertexArray(null);
  }

  render(camera: CameraParams, params: FrameParams): void {
    const gl = this.gl;
    const aspect = this.width / this.height;
    const proj = mat4Perspective(camera.fov, aspect, 0.045, 70);
    const flashDir: [number, number, number] = [
      Math.sin(camera.yaw) * Math.cos(camera.pitch),
      Math.sin(camera.pitch),
      -Math.cos(camera.yaw) * Math.cos(camera.pitch),
    ];
    const eye: [number, number, number] = [camera.x, camera.y, camera.z];
    // Camera roll: rotate the up vector around the view axis.
    const fwd = flashDir;
    // right = forward × worldUp = (-fwd.z, 0, fwd.x)
    let rx = -fwd[2];
    const ry = 0;
    let rz = fwd[0];
    const rl = Math.hypot(rx, ry, rz) || 1;
    rx /= rl;
    rz /= rl;
    // up = right × forward
    const ux = ry * fwd[2] - rz * fwd[1];
    const uy = rz * fwd[0] - rx * fwd[2];
    const uz = rx * fwd[1] - ry * fwd[0];
    const cr = Math.cos(camera.roll);
    const sr = Math.sin(camera.roll);
    const up: [number, number, number] = [ux * cr + rx * sr, uy * cr + ry * sr, uz * cr + rz * sr];
    const view = mat4LookAt(eye, [eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]], up);
    this.viewProj = mat4Multiply(proj, view);

    // Light view-projection for the flashlight shadow map.
    const target: [number, number, number] = [eye[0] + flashDir[0], eye[1] + flashDir[1], eye[2] + flashDir[2]];
    let lUp: [number, number, number] = [0, 1, 0];
    if (Math.abs(flashDir[1]) > 0.95) lUp = [0, 0, 1];
    const lView = mat4LookAt(eye, target, lUp);
    const lProj = mat4Perspective((96 * Math.PI) / 180, 1, 0.05, 22);
    this.shadowVP = mat4Multiply(lProj, lView);

    const useShadow = !params.lowQuality && params.flashOn;
    if (useShadow) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.depthProg);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.depthProg, 'uViewProj'), false, this.shadowVP);
      gl.uniform1f(gl.getUniformLocation(this.depthProg, 'uTime'), params.time);
      const drawDepth = (m: GpuMesh | null) => {
        if (!m) return;
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      };
      drawDepth(this.staticMesh);
      if (params.entityVisible) drawDepth(this.entityMesh);
      gl.bindVertexArray(null);
      gl.enable(gl.CULL_FACE);
    }

    // Scene pass.
    const sceneT = this.sceneTarget!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneT.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.clearColor(params.fogColor[0], params.fogColor[1], params.fogColor[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawScene(this.mainProg, params, params.lights, camera, false);

    // Decals: alpha blended, no depth write.
    if (this.decalMesh) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      this.drawScene(this.mainProg, params, params.lights, camera, true);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    // Post-processing chain.
    const bloomA = this.bloomA!;
    const bloomB = this.bloomB!;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(this.fsVao);
    const fullscreen = () => gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!params.lowQuality && params.bloomStrength > 0.001) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloomA.fbo);
      const bw = Math.max(32, Math.round(this.width / 4));
      const bh = Math.max(32, Math.round(this.height / 4));
      gl.viewport(0, 0, bw, bh);
      gl.useProgram(this.brightProg);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, sceneT.tex);
      gl.uniform1i(gl.getUniformLocation(this.brightProg, 'uTex'), 0);
      gl.uniform1f(gl.getUniformLocation(this.brightProg, 'uThreshold'), 0.66);
      fullscreen();

      gl.useProgram(this.blurProg);
      gl.uniform1i(gl.getUniformLocation(this.blurProg, 'uTex'), 0);
      const blur = (src: { fbo: WebGLFramebuffer }, dst: { fbo: WebGLFramebuffer }, dx: number, dy: number) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
        gl.viewport(0, 0, bw, bh);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, src === bloomA ? bloomA.tex : bloomB.tex);
        gl.uniform2f(gl.getUniformLocation(this.blurProg, 'uDir'), dx / bw, dy / bh);
        fullscreen();
      };
      for (let i = 0; i < 2; i++) {
        blur(bloomA, bloomB, 1.0, 0);
        blur(bloomB, bloomA, 0, 1.0);
      }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.useProgram(this.finalProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneT.tex);
    gl.uniform1i(gl.getUniformLocation(this.finalProg, 'uScene'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, bloomA.tex);
    gl.uniform1i(gl.getUniformLocation(this.finalProg, 'uBloom'), 1);
    gl.uniform1f(gl.getUniformLocation(this.finalProg, 'uTime'), params.time);
    gl.uniform1f(gl.getUniformLocation(this.finalProg, 'uBloomStrength'), params.lowQuality ? 0 : params.bloomStrength);
    gl.uniform1f(gl.getUniformLocation(this.finalProg, 'uVignette'), 1.0);
    gl.uniform1f(gl.getUniformLocation(this.finalProg, 'uGrain'), params.lowQuality ? 0.012 : 0.03);
    gl.uniform3f(gl.getUniformLocation(this.finalProg, 'uFlash'), params.flashSky * 0.1, params.flashSky * 0.12, params.flashSky * 0.13);
    fullscreen();
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    void ATLAS_SIZE;
  }
}
